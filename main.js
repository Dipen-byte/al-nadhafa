/*
 * main.js - everything the browser does on the website
 * ---------------------------------------------------------------
 * 1. Language switch (English <-> Arabic)
 * 2. Mobile menu
 * 3. Quote form: check the fields, then open WhatsApp with the message ready
 *
 * It is wrapped in a function so our variables never clash with anything else.
 * Translations are loaded first from translations.js.
 */
(function () {
  'use strict';

  // Small shortcuts so the code below stays short and readable.
  // $('#id')  -> first matching element      $$('.class') -> list of all matches
  function $(selector, parent)  { return (parent || document).querySelector(selector); }
  function $$(selector, parent) { return Array.prototype.slice.call((parent || document).querySelectorAll(selector)); }


  /* ===============================================================
   * 1. LANGUAGE SWITCH
   * ===============================================================
   * Idea: the English text is already in the HTML. When the page loads we
   * remember it, so we can put it back if the visitor returns to English.
   * Arabic comes from translations.js.
   */
  var arabic  = window.TRANSLATIONS.ar;
  var english = {};              // filled in below from the page itself
  var currentLang = 'en';

  // Remember the original English text of every translatable element.
  $$('[data-i18n]').forEach(function (el) {
    var key = el.dataset.i18n;
    if (!(key in english)) english[key] = el.innerHTML;
  });
  $$('[data-i18n-ph]').forEach(function (el) {            // placeholders (text inside empty inputs)
    english[el.dataset.i18nPh] = el.getAttribute('placeholder');
  });

  // Messages that only appear after the form is used (not present in the HTML).
  english.ok = 'Opening WhatsApp… just press Send there and we will reply shortly.';

  // Get the text for a key in the language that is currently selected.
  function text(key) {
    var dictionary = currentLang === 'ar' ? arabic : english;
    return dictionary[key] || english[key] || '';           // fall back to English if a key is missing
  }

  function setLanguage(lang, remember) {
    currentLang = lang;

    // Arabic is written right-to-left, so the whole page direction must flip.
    document.documentElement.lang = lang;
    document.documentElement.dir  = (lang === 'ar') ? 'rtl' : 'ltr';

    // Swap the text of every translatable element.
    // (innerHTML is safe here: the strings are our own, never typed by visitors.)
    $$('[data-i18n]').forEach(function (el) {
      var value = text(el.dataset.i18n);
      if (value) el.innerHTML = value;
    });
    $$('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', text(el.dataset.i18nPh));
    });

    $('#lang').value = lang;                                 // keep the dropdown in sync
    document.title = (lang === 'ar')
      ? 'النظافة الذهبية لخدمات التنظيف ش.ذ.م.م | خدمات تنظيف احترافية في دبي'
      : 'Al Nadhafa Aldhahabia Cleaning Services L.L.C. | Professional Cleaning in Dubai';

    // Save the choice so the visitor gets the same language next time.
    if (remember) {
      try { localStorage.setItem('lang', lang); } catch (e) { /* storage blocked - not a problem */ }
    }
  }

  // When the visitor picks a language from the dropdown...
  $('#lang').addEventListener('change', function () {
    setLanguage(this.value === 'ar' ? 'ar' : 'en', true);
  });

  // On page load: use the language they chose last time (if any).
  var savedLang = null;
  try { savedLang = localStorage.getItem('lang'); } catch (e) { /* ignore */ }
  if (savedLang === 'ar') setLanguage('ar', false);

  // Footer year updates itself, so it never goes out of date.
  $('#yr').textContent = new Date().getFullYear();


  /* ===============================================================
   * 2. MOBILE MENU (the "hamburger" button)
   * =============================================================== */
  var burger = $('#burger');
  var menu   = $('#nav');

  function closeMenu() {
    menu.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');           // tells screen readers the menu is closed
  }

  burger.addEventListener('click', function () {
    var isOpen = menu.classList.toggle('open');              // show / hide the menu
    burger.setAttribute('aria-expanded', String(isOpen));
  });

  // Close the menu after tapping a link, or when pressing the Escape key.
  $$('#nav a').forEach(function (link) { link.addEventListener('click', closeMenu); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });


  /* ===============================================================
   * 3. QUOTE FORM  ->  WhatsApp
   * ===============================================================
   * No server needed. When the visitor presses the button we:
   *   a) check the fields
   *   b) build a ready-written WhatsApp message from their answers
   *   c) open WhatsApp (app on phone, WhatsApp Web on computer)
   * The visitor just presses "Send" inside WhatsApp.
   */
  var form      = $('#form');
  var statusBox = $('#status');

  var WHATSAPP_NUMBER = '971505604541';            // your number, country code first, no + or spaces

  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
  var PHONE_PATTERN = /^\+?[0-9][0-9\s\-()]{6,18}$/;

  // Show or hide the red error under one field. Returns true when the field is bad.
  function flag(fieldId, isBad) {
    var input = $('#' + fieldId);
    input.closest('.field').classList.toggle('bad', isBad);   // CSS shows the red message
    input.setAttribute('aria-invalid', String(isBad));
    return isBad;
  }

  // Check all fields. Returns true only when everything is fine.
  function formIsValid() {
    var value = function (id) { return $('#' + id).value.trim(); };
    var problems = [
      flag('name',    value('name').length < 2),
      flag('phone',   !PHONE_PATTERN.test(value('phone'))),
      flag('email',   value('email') !== '' && !EMAIL_PATTERN.test(value('email'))),  // email is optional
      flag('service', value('service') === ''),
      flag('message', value('message').length < 5),
      flag('consent', !$('#consent').checked)
    ];
    return problems.indexOf(true) === -1;          // true = no problems found
  }

  // Once a field shows an error, re-check as the visitor fixes it.
  $$('input, select, textarea', form).forEach(function (field) {
    field.addEventListener('input', function () {
      if (field.closest('.field.bad')) formIsValid();
    });
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();                        // stop the normal page reload

    if (!formIsValid()) {
      var firstBad = $('.field.bad input, .field.bad select, .field.bad textarea', form);
      if (firstBad) firstBad.focus();              // jump to the first mistake
      return;
    }

    // Name of the chosen service, as shown in the dropdown.
    var serviceSelect = $('#service');
    var serviceName = serviceSelect.options[serviceSelect.selectedIndex].text;

    // Write the WhatsApp message line by line.
    var lines = [
      'Hello, I would like a cleaning quote.',
      '',
      'Name: '    + $('#name').value.trim(),
      'Phone: '   + $('#phone').value.trim(),
      'Email: '   + ($('#email').value.trim() || '-'),
      'Service: ' + serviceName,
      'Details: ' + $('#message').value.trim()
    ];

    // encodeURIComponent makes the text safe to put inside a web address.
    var url = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(lines.join('\n'));

    statusBox.className = 'status ok';
    statusBox.textContent = text('ok');
    window.open(url, '_blank', 'noopener');        // open WhatsApp in a new tab
    form.reset();
  });
})();
