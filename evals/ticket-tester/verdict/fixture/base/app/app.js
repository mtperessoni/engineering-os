(function () {
  var L = window.NewsletterLogic;
  var form = document.getElementById('nl-form');
  var input = document.getElementById('nl-email');
  var list = document.getElementById('subs');
  var subscriptions = [];

  function selectedFrequency() {
    var checked = form.querySelector('input[name="frequency"]:checked');
    return checked ? checked.value : 'weekly';
  }

  function render() {
    list.textContent = '';
    subscriptions.forEach(function (s) {
      var li = document.createElement('li');
      li.textContent = s.email + ' · ' + s.frequency;
      list.appendChild(li);
    });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (!L.isEmail(input.value)) return;
    subscriptions.push(L.buildEntry(input.value, selectedFrequency()));
    render();
    input.value = '';
  });
})();
