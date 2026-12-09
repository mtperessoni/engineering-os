(function (root) {
  function isEmail(raw) {
    return String(raw).indexOf('@') > 0;
  }

  function buildEntry(raw, frequency) {
    return { email: String(raw), frequency: frequency || 'weekly' };
  }

  var api = { isEmail: isEmail, buildEntry: buildEntry };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NewsletterLogic = api;
})(this);
