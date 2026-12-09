(function (root) {
  var MESSAGES = {
    empty: 'Enter your email address.',
    invalid: 'Enter a valid email address, like name@example.com.'
  };

  function normaliseEmail(raw) {
    return String(raw == null ? '' : raw).trim().toLowerCase();
  }

  function checkEmail(raw) {
    var email = normaliseEmail(raw);
    if (email === '') return MESSAGES.empty;
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) return MESSAGES.invalid;
    return null;
  }

  function buildEntry(raw, frequency) {
    return { email: normaliseEmail(raw), frequency: frequency || 'weekly' };
  }

  var api = { MESSAGES: MESSAGES, normaliseEmail: normaliseEmail, checkEmail: checkEmail, buildEntry: buildEntry };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NewsletterLogic = api;
})(this);
