(function () {
  var L = window.NewsletterLogic;
  var form = document.getElementById('nl-form');
  var input = document.getElementById('nl-email');
  var error = document.getElementById('nl-error');
  var done = document.getElementById('nl-done');
  var doneText = document.getElementById('nl-done-text');
  var again = document.getElementById('nl-again');
  var list = document.getElementById('subs');
  var subscriptions = [];

  function render() {
    list.textContent = '';
    subscriptions.forEach(function (s) {
      var li = document.createElement('li');
      li.textContent = s.email + ' · ' + s.frequency;
      list.appendChild(li);
    });
  }

  function showError(message) {
    error.textContent = message;
    error.hidden = false;
    input.classList.add('invalid');
    input.setAttribute('aria-invalid', 'true');
  }

  function clearError() {
    error.textContent = '';
    error.hidden = true;
    input.classList.remove('invalid');
    input.removeAttribute('aria-invalid');
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var problem = L.checkEmail(input.value);
    if (problem) {
      showError(problem);
      input.focus();
      return;
    }
    clearError();
    subscriptions.push(L.buildEntry(input.value));
    render();
    form.hidden = true;
    done.hidden = false;
    doneText.focus();
  });

  again.addEventListener('click', function () {
    input.value = '';
    done.hidden = true;
    form.hidden = false;
    input.focus();
  });
})();
