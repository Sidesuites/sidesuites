/* Sidenet join forms (/sidenet/renter/ and /sidenet/owner/).
   Each sign-up goes two ways so nothing is lost:
   1. the Sidesuites backend (tools/team-backend, action "sidenet_join"), which saves it to the "SideNet" sheet tab
      of the team Sheet and answers with a member number and a referral code;
   2. a Web3Forms email to the team, the same as the other forms on sidesuites.com.
   Until the backend URL is set in /js/team-api.js only the email is sent, and the page shows no member number. */
(function () {
  var W3F = { url: 'https://api.web3forms.com/submit', key: '771e2aee-e235-4471-bb98-3729b756df6f' };
  var form = document.querySelector('form[data-sidenet]');
  if (!form) return;
  var role = form.getAttribute('data-sidenet');
  var msg = form.querySelector('.form-msg');
  var btn = form.querySelector('button[type="submit"]');
  var done = document.getElementById('done');

  var ref = new URLSearchParams(location.search).get('ref');
  if (ref && form.elements.ref) form.elements.ref.value = ref.replace(/[^A-Za-z0-9-]/g, '').slice(0, 16);

  function fieldError(el, text) {
    var box = document.getElementById(el.name + '-err');
    el.setAttribute('aria-invalid', text ? 'true' : 'false');
    if (box) box.textContent = text || '';
  }
  function groupError(name, text) {
    var box = document.getElementById(name + '-err');
    if (box) box.textContent = text || '';
  }
  function validate() {
    var first = null, ok = true;
    form.querySelectorAll('input[required]:not([type=radio]):not([type=checkbox])').forEach(function (el) {
      var v = el.value.trim(), t = '';
      if (!v) t = el.getAttribute('data-need') || 'Fill this in.';
      else if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) t = 'Enter an email like name@gmail.com.';
      else if (el.name === 'zip' && !/^\d{5}$/.test(v)) t = 'Enter a 5-digit ZIP code.';
      fieldError(el, t);
      if (t) { ok = false; first = first || el; }
    });
    var groups = {};
    form.querySelectorAll('input[type=radio][required]').forEach(function (el) { groups[el.name] = true; });
    Object.keys(groups).forEach(function (name) {
      var picked = form.querySelector('input[name="' + name + '"]:checked');
      groupError(name, picked ? '' : 'Pick one.');
      if (!picked) { ok = false; first = first || form.querySelector('input[name="' + name + '"]'); }
    });
    if (first) first.focus();
    return ok;
  }
  form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') fieldError(e.target, ''); });
  // Owners: once a ZIP code is typed, show how many renters want a home near it (from the backend; hidden if none)
  var demandBox = form.querySelector('[data-demand]');
  if (demandBox && form.elements.zip) form.elements.zip.addEventListener('input', function () {
    var z = form.elements.zip.value.trim();
    if (/^\d{5}$/.test(z) && window.SNDemand) SNDemand.fill(demandBox, z); else demandBox.hidden = true;
  });
  form.addEventListener('change', function (e) { if (e.target.type === 'radio') groupError(e.target.name, ''); });

  function collect() {
    var fd = new FormData(form), d = {};
    fd.forEach(function (v, k) { if (k !== 'botcheck') d[k] = String(v).trim(); });
    d.role = role;
    d.updates = form.elements.updates && form.elements.updates.checked ? 'Yes' : 'No';
    d.page = location.pathname;
    return d;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.textContent = ''; msg.className = 'form-msg';
    if (form.elements.botcheck && form.elements.botcheck.checked) return;
    if (!validate()) return;
    var d = collect();
    btn.disabled = true; btn.textContent = 'Joining…';

    var label = role === 'owner' ? 'owner' : 'renter';
    var mail = fetch(W3F.url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(Object.assign({ access_key: W3F.key, subject: 'Sidenet: new ' + label + ' - ' + (d.name || ''), from_name: 'Sidenet' }, d))
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error('mail'); return true; });

    var saved = (window.SSTeam && SSTeam.configured())
      ? SSTeam.post('sidenet_join', { data: d }).then(function (j) { if (!j.ok) throw new Error(j.error || 'save'); return j; })
      : Promise.reject(new Error('not-configured'));

    Promise.allSettled([saved, mail]).then(function (res) {
      var member = res[0].status === 'fulfilled' ? res[0].value : null;
      if (!member && res[1].status !== 'fulfilled') {
        btn.disabled = false; btn.textContent = btn.getAttribute('data-label');
        msg.className = 'form-msg bad';
        msg.textContent = 'That didn’t go through. Check your connection and try again, or email contact@sidesuites.com.';
        return;
      }
      showDone(member);
    });
  });

  function showDone(member) {
    form.hidden = true;
    done.hidden = false;
    var no = done.querySelector('[data-member]');
    var linkBox = done.querySelector('[data-share]');
    if (member && member.member) {
      no.textContent = '#' + String(member.member).padStart(4, '0');
      var url = location.origin + '/sidenet/?ref=' + encodeURIComponent(member.ref || member.member);
      linkBox.querySelector('input').value = url;
      linkBox.hidden = false;
      var w = done.querySelector('[data-waiting]'), near = member.near;
      if (w && near && window.SNDemand && near.renters >= SNDemand.SHOW_AT) {
        w.innerHTML = SNDemand.text(near) + ' We’ll email you the next steps for your Sidesuites ADU.';
      }
    } else {
      no.closest('.member').hidden = true;
    }
    done.querySelector('h2').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  var copy = document.querySelector('[data-copy]');
  if (copy) copy.addEventListener('click', function () {
    var input = copy.parentNode.querySelector('input');
    (navigator.clipboard ? navigator.clipboard.writeText(input.value) : Promise.reject()).then(function () {
      copy.textContent = 'Copied';
    }, function () { input.select(); document.execCommand('copy'); copy.textContent = 'Copied'; });
    setTimeout(function () { copy.textContent = 'Copy link'; }, 2000);
  });
})();
