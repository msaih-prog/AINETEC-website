// Applies the "Site Control" switches (config table, managed from
// assignments.html) to elements marked with the js-toggle-* classes.
// Everything stays hidden by default (current site behavior) if the
// request fails or the columns don't exist yet in Supabase.
(async function () {
  try {
    const { data, error } = await sb
      .from('config')
      .select('show_extended_deadline_banner, show_programme, show_copyright_form_link')
      .eq('id', 1)
      .single();
    if (error || !data) return;

    const reveal = (selector, on) => {
      if (!on) return;
      document.querySelectorAll(selector).forEach((el) => { el.style.display = ''; });
    };
    const hide = (selector, on) => {
      if (!on) return;
      document.querySelectorAll(selector).forEach((el) => { el.style.display = 'none'; });
    };

    reveal('.js-toggle-deadline-banner', data.show_extended_deadline_banner);
    // dates.html: swap the plain "Paper Submission Deadline" date for the
    // struck-through old date + new date, using the same switch.
    hide('.js-hide-when-deadline-extended', data.show_extended_deadline_banner);
    reveal('.js-toggle-programme', data.show_programme);
    reveal('.js-toggle-copyright', data.show_copyright_form_link);
  } catch (e) {
    console.error('site-toggles.js:', e);
  }
})();
