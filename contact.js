/* Contact composer — builds a prefilled mailto from intent + name + message.
   Pure core is UMD so it can be unit-tested in Node; DOM wiring is guarded. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ContactComposer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var EMAIL = 'jamiltajwar2007@gmail.com';
  var INTENTS = {
    freelance: {
      label: 'Freelance build',
      subject: 'Freelance build enquiry',
      hint: 'What are you building, what does done look like, and when does it need to ship?'
    },
    research: {
      label: 'Research collaboration',
      subject: 'Research collaboration',
      hint: 'What is the research question, what evidence exists so far, and where would I fit?'
    },
    question: {
      label: 'Technical question',
      subject: 'Technical question',
      hint: 'Ask it plainly — the system, the constraint, and what you have already tried.'
    }
  };
  var MAX_NAME = 80;
  var MAX_MESSAGE = 4000;

  function clean(value, max) {
    return String(value == null ? '' : value).replace(/\r\n?/g, '\n').trim().slice(0, max);
  }

  function buildMessage(input) {
    input = input || {};
    var intent = INTENTS[input.intent] ? input.intent : 'freelance';
    var name = clean(input.name, MAX_NAME);
    var message = clean(input.message, MAX_MESSAGE);
    var subject = INTENTS[intent].subject + (name ? ' — ' + name : '');
    var lines = ['Hi Jamil,', ''];
    if (message) lines.push(message, '');
    lines.push(name ? '— ' + name : '— (your name)');
    lines.push('Sent from the contact composer on your portfolio.');
    var body = lines.join('\n');
    return {
      intent: intent,
      subject: subject,
      body: body,
      href: 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body),
      ready: message.length >= 10
    };
  }

  return { EMAIL: EMAIL, INTENTS: INTENTS, MAX_NAME: MAX_NAME, MAX_MESSAGE: MAX_MESSAGE, buildMessage: buildMessage };
});

(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.ContactComposer) return;
  var form = document.getElementById('composerForm');
  if (!form) return;
  var core = window.ContactComposer;
  var nameInput = document.getElementById('composerName');
  var messageInput = document.getElementById('composerMessage');
  var hint = document.getElementById('composerHint');
  var subjectPreview = document.getElementById('composerSubject');
  var sendLink = document.getElementById('composerSend');
  var copyButton = document.getElementById('composerCopy');
  var count = document.getElementById('composerCount');
  var status = document.getElementById('composerStatus');
  var radios = Array.prototype.slice.call(form.querySelectorAll('input[name="composerIntent"]'));
  var copyTimer = 0;

  function current() {
    var checked = radios.filter(function (r) { return r.checked; })[0];
    return core.buildMessage({
      intent: checked ? checked.value : 'freelance',
      name: nameInput.value,
      message: messageInput.value
    });
  }

  function render() {
    var built = current();
    hint.textContent = core.INTENTS[built.intent].hint;
    subjectPreview.textContent = built.subject;
    sendLink.href = built.href;
    sendLink.setAttribute('aria-disabled', built.ready ? 'false' : 'true');
    sendLink.classList.toggle('is-waiting', !built.ready);
    count.textContent = messageInput.value.length + ' / ' + core.MAX_MESSAGE +
      (built.ready ? '' : ' · add at least 10 characters');
  }

  form.addEventListener('input', render);
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var built = current();
    if (!built.ready) {
      status.textContent = 'Write a few more words first — ten characters minimum.';
      messageInput.focus();
      return;
    }
    status.textContent = 'Opening your mail app with the message prefilled.';
    window.location.href = built.href;
  });
  sendLink.addEventListener('click', function (event) {
    if (!current().ready) {
      event.preventDefault();
      status.textContent = 'Write a few more words first — ten characters minimum.';
      messageInput.focus();
    }
  });
  copyButton.addEventListener('click', function () {
    var built = current();
    var text = 'Subject: ' + built.subject + '\n\n' + built.body;
    function done(ok) {
      status.textContent = ok ? 'Message copied — paste it into any mail app.' :
        'Copy failed — select the preview text and copy it manually.';
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(function () { status.textContent = ''; }, 4000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else done(false);
  });
  render();
})();
