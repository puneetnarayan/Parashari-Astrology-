/* Login screen. The password is checked by Supabase Auth and is never stored
   in this code. The page starts locked (<body class="locked">) and opens only
   for the owner's account. Client data is protected by the database's own
   access rules, not by this screen. */
(function () {
  const OWNER_ID = '6b7c07aa-f233-49b8-9cca-d3cd009e5bda';
  const $ = id => document.getElementById(id);
  const auth = () => window.ParashariSupabase && window.ParashariSupabase.client && window.ParashariSupabase.client.auth;
  const say = text => { $('loginMsg').textContent = text; };

  // This file runs before the rest of the app has downloaded, so sign-in is usable at once.
  const appReady = new Promise(done => document.addEventListener('DOMContentLoaded', () => setTimeout(done)));

  async function open() {
    say('Loading…'); await appReady;
    if (typeof snCloudSearch !== 'function') { say('The app did not load. Reload the page.'); return; }
    say(''); document.body.classList.remove('locked');
    snCheckSupabaseConnection(); snCloudSearch();
  }
  async function admit(user) {
    if (user && user.id === OWNER_ID) { await open(); return true; }
    if (user) { await auth().signOut({ scope: 'local' }); say('This account does not have access to this app.'); }
    return false;
  }

  async function start() {
    $('loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('loginBtn'); btn.disabled = true; say('Signing in…');
      try {
        const { data, error } = await auth().signInWithPassword({ email: $('loginEmail').value.trim(), password: $('loginPassword').value });
        $('loginPassword').value = '';
        if (error) say(error.status === 400 ? 'Wrong email or password.' : 'Could not sign in. Check your internet connection and try again.');
        else await admit(data.user);
      } catch (err) { say('Could not sign in. Check your internet connection and try again.'); }
      btn.disabled = false;
    });
    $('logoutBtn').addEventListener('click', async () => { await auth().signOut({ scope: 'local' }); location.reload(); }); // reload clears the client on screen
    if (!auth()) { say('The login service did not load. Reload the page.'); $('loginBtn').disabled = true; return; }
    auth().onAuthStateChange(event => { if (event === 'SIGNED_OUT') document.body.classList.add('locked'); });
    const { data } = await auth().getSession();
    if (!(data.session && await admit(data.session.user))) $('loginEmail').focus();
  }
  start();
})();
