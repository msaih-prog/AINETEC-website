// ADMIN function (JWT required, same as send-email): used by payments.html.
// Acts as a secure gateway to the SEPARATE Supabase project
// (djsgjbztdqowdhrelvkt) that stores camera-ready submissions: that project
// has no notion of an AINETEC admin, so any PII read (registrations), signed
// URL generation, or "payment verified" toggle must go through here, where the
// caller is first verified as an authenticated AINETEC admin.
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const CONFERENCE_CODE = "AINETEC";
const SITE_URL = "https://www.ainetec.com";
const CHAIR_EMAIL = "ainetec@isga.ma";
const BRAND_COLOR = "#2b3fe0";

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Separate project dedicated to camera-ready storage — secrets to set in this
// project's Function Secrets (never in a client-side file):
//   CAMERA_READY_SUPABASE_URL = https://djsgjbztdqowdhrelvkt.supabase.co
//   CAMERA_READY_SERVICE_ROLE_KEY = (the separate project's secret key)
const crAdmin = createClient(
  Deno.env.get("CAMERA_READY_SUPABASE_URL")!,
  Deno.env.get("CAMERA_READY_SERVICE_ROLE_KEY")!,
);

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = "conference@ainetec.com";

async function dashboard() {
  const { data: acceptedPapers, error: pError } = await supabaseAdmin
    .from("papers")
    .select("id, paper_id, titre, nom_auteur, prenom_auteur, email_auteur, decision, participant_origin, date_envoi_decision, camera_ready_reminders_sent")
    .in("decision", ["Accepted", "Accepted_Poster"])
    .eq("statut", "Envoyé")
    .order("date_envoi_decision");
  if (pError) throw pError;

  const { data: registrations, error: rError } = await crAdmin
    .from("registrations")
    .select("*")
    .eq("conference", CONFERENCE_CODE)
    .order("created_at", { ascending: false });
  if (rError) throw rError;

  return { succes: true, acceptedPapers: acceptedPapers || [], registrations: registrations || [] };
}

async function signedUrl(path: string) {
  if (!path || !path.startsWith(`${CONFERENCE_CODE}/`)) {
    return { succes: false, message: "Invalid path." };
  }
  const { data, error } = await crAdmin.storage.from("camera-ready").createSignedUrl(path, 300);
  if (error || !data) return { succes: false, message: error?.message || "URL not found." };
  return { succes: true, url: data.signedUrl };
}

async function verifyPayment(registrationId: string, verified: boolean) {
  const { error } = await crAdmin
    .from("registrations")
    .update({ payment_verified: verified })
    .eq("id", registrationId)
    .eq("conference", CONFERENCE_CODE);
  if (error) return { succes: false, message: error.message };
  return { succes: true };
}

// Deletes, for THIS conference only, every "registrations" row and every
// Storage file (Oral + Poster). Irreversible: the double-confirm and JSON
// backup happen client-side in payments.html before this is called.
const FILE_FOLDERS = [
  ["Oral", "Payment_Proof"], ["Oral", "Copyright_Form"], ["Oral", "Camera_Ready"], ["Oral", "Source_Files"],
  ["Poster", "Payment_Proof"],
];

async function deleteAll() {
  const allPaths: string[] = [];
  for (const [type, category] of FILE_FOLDERS) {
    const folder = `${CONFERENCE_CODE}/${type}/${category}`;
    const { data: files, error: listError } = await crAdmin.storage.from("camera-ready").list(folder, { limit: 1000 });
    if (listError) return { succes: false, message: `List error (${folder}): ${listError.message}` };
    for (const f of files || []) allPaths.push(`${folder}/${f.name}`);
  }

  if (allPaths.length > 0) {
    const { error: removeError } = await crAdmin.storage.from("camera-ready").remove(allPaths);
    if (removeError) return { succes: false, message: `File deletion error: ${removeError.message}` };
  }

  const { error: delError } = await crAdmin.from("registrations").delete().eq("conference", CONFERENCE_CODE);
  if (delError) return { succes: false, message: `Registrations deletion error: ${delError.message}` };

  return { succes: true, message: `${allPaths.length} file(s) and all ${CONFERENCE_CODE} registrations deleted.` };
}

async function remind(paperId: string) {
  const { data: p, error } = await supabaseAdmin
    .from("papers")
    .select("paper_id, titre, email_auteur, nom_auteur, prenom_auteur, decision, participant_origin, statut, camera_ready_reminders_sent")
    .eq("id", paperId)
    .single();
  if (error || !p) return { succes: false, message: "Paper not found." };
  if (p.decision !== "Accepted" && p.decision !== "Accepted_Poster") {
    return { succes: false, message: "This paper is not accepted." };
  }
  if (!p.participant_origin) {
    return { succes: false, message: "Participant Origin missing for this paper." };
  }

  const { data: existing } = await crAdmin
    .from("registrations")
    .select("id")
    .eq("conference", CONFERENCE_CODE)
    .eq("paper_id", p.paper_id)
    .maybeSingle();
  if (existing) return { succes: false, message: "This paper already submitted its camera-ready." };

  const { data: cfg } = await supabaseAdmin
    .from("config")
    .select("camera_ready_token_oral_moroccan, camera_ready_token_oral_international, camera_ready_token_poster_moroccan, camera_ready_token_poster_international")
    .eq("id", 1)
    .single();
  if (!cfg) return { succes: false, message: "Configuration not found." };

  const isOral = p.decision === "Accepted";
  const isMoroccan = p.participant_origin === "Moroccan";
  const token = isOral
    ? (isMoroccan ? cfg.camera_ready_token_oral_moroccan : cfg.camera_ready_token_oral_international)
    : (isMoroccan ? cfg.camera_ready_token_poster_moroccan : cfg.camera_ready_token_poster_international);
  if (!token) return { succes: false, message: "Camera-ready token missing in config." };

  const cameraReadyLink = `${SITE_URL}/camera-ready.html?token=${token}`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `AINETEC 2027 Organizing Committee <${FROM_EMAIL}>`,
      to: [p.email_auteur],
      reply_to: CHAIR_EMAIL,
      subject: `[AINETEC 2027] Reminder - Camera-Ready Submission Required - Paper ID ${p.paper_id}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.8;color:#1c2b3a;max-width:700px;">
        <p>Dear Corresponding Author,</p>
        <p>This is a <strong>friendly reminder</strong> that we have not yet received your camera-ready submission for paper <strong>ID ${p.paper_id}: "${p.titre}"</strong>, accepted at AINETEC 2027.</p>
        <p>Please complete your camera-ready submission as soon as possible using the link below:</p>
        <p style="margin:20px 0;"><a href="${cameraReadyLink}" style="display:inline-block;background:${BRAND_COLOR};color:#ffffff;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold;">Submit Camera-Ready</a></p>
        <p style="font-size:12px;color:#5a6b80;">If the button doesn't work, copy this link into your browser: ${cameraReadyLink}</p>
        <p>We sincerely thank you for your collaboration.</p>
        <hr style="border:none;border-top:1px solid #ddd;margin:20px 0;">
        <p>With our highest regards,<br>The Organizing Committee<br>AINETEC 2027<br>
        <a href="${SITE_URL}" style="color:${BRAND_COLOR};">${SITE_URL.replace("https://", "")}</a> | <a href="mailto:${CHAIR_EMAIL}" style="color:${BRAND_COLOR};">${CHAIR_EMAIL}</a></p>
      </div>`,
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    return { succes: false, message: `Resend refused the send (${res.status}): ${errBody}` };
  }

  const newCount = (p.camera_ready_reminders_sent || 0) + 1;
  await supabaseAdmin.from("papers").update({ camera_ready_reminders_sent: newCount }).eq("id", paperId);

  return { succes: true, message: `Reminder sent to ${p.email_auteur}`, remindersSent: newCount };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ succes: false, message: "Method not allowed." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ succes: false, message: "Not authenticated." }, 401);

    const { data: admin } = await supabaseAdmin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!admin) return json({ succes: false, message: "Access denied." }, 403);

    const body = await req.json();
    let result;
    switch (body.action) {
      case "dashboard":
        result = await dashboard();
        break;
      case "signed_url":
        result = await signedUrl(body.path);
        break;
      case "verify_payment":
        result = await verifyPayment(body.registrationId, !!body.verified);
        break;
      case "remind":
        result = await remind(body.paperId);
        break;
      case "delete_all":
        result = await deleteAll();
        break;
      default:
        result = { succes: false, message: "Unknown action." };
    }
    return json(result);
  } catch (e) {
    return json({ succes: false, message: e instanceof Error ? e.message : String(e) }, 500);
  }
});
