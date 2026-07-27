// PUBLIC function (JWT verification disabled in the Supabase dashboard, same as
// reviewer-dashboard/reviewer-get/reviewer-submit): called from camera-ready.html,
// a page with no admin session, right after a camera-ready submission has been
// saved successfully (stored in the SEPARATE Supabase project used for storage).
// Sends the confirmation email from the usual conference@ainetec.com address via
// Resend, reusing the same credentials as send-email.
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

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = "conference@ainetec.com";
const CHAIR_EMAIL = "ainetec@isga.ma";
const SITE_URL = "https://www.ainetec.com";
const BRAND_COLOR = "#2b3fe0";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ succes: false, message: "Méthode non autorisée." }, 405);

  try {
    const { firstName, lastName, email, paperId } = await req.json();
    if (!email || !paperId) {
      return json({ succes: false, message: "Paramètres manquants." }, 400);
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `AINETEC 2027 Organizing Committee <${FROM_EMAIL}>`,
        to: [email],
        reply_to: CHAIR_EMAIL,
        subject: `[AINETEC 2027] Camera-Ready Submission Received – Paper ID ${paperId}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.8;color:#1c2b3a;max-width:700px;">
          <p>Dear ${firstName || ""} ${lastName || ""},</p>
          <p>We confirm that we have successfully received your camera-ready submission for paper <strong>ID ${paperId}</strong>, submitted to AINETEC 2027.</p>
          <p>Our team will review your submission and get back to you if any additional information or corrections are needed.</p>
          <p>With our highest regards,<br>The Organizing Committee<br>AINETEC 2027<br>
          <a href="${SITE_URL}" style="color:${BRAND_COLOR};">${SITE_URL.replace("https://", "")}</a> | <a href="mailto:${CHAIR_EMAIL}" style="color:${BRAND_COLOR};">${CHAIR_EMAIL}</a></p>
        </div>`,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Resend a refusé l'envoi (${res.status}): ${errBody}`);
    }

    return json({ succes: true, message: "Confirmation envoyée." });
  } catch (e) {
    return json({ succes: false, message: e instanceof Error ? e.message : String(e) }, 500);
  }
});
