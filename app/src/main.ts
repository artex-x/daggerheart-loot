import { mount } from 'svelte';
import App from './App.svelte';
import { seeded } from './lib/roll.js';
import { browserEnv, queryClock, TEST_NOW } from './ports/index.js';
import type { Env } from './ports/index.js';
import { authKeyOf, lazyCloud } from './ports/lazy-cloud.js';
import { takeConnect, takeRedirect } from './ports/redirect.js';
/* The UI face, upright and italic, served from the build's own `/assets/`
   (DESIGN.md, "The Local Font Rule"). */
import '@fontsource-variable/source-sans-3/wght.css';
import '@fontsource-variable/source-sans-3/wght-italic.css';
/* The face of headings and record names: one weight, and `600.css` alone holds the
   `unicode-range` of each subset. */
import '@fontsource/source-serif-4/600.css';
import './styles/tokens.css';

const target = document.getElementById('app');
if (!target) throw new Error('no #app element');
const root = target;

/* Before the router is made: it reads the bar once at its making
   (docs/specs/ROUTES.md, "Connect an app"). */
takeConnect();
const env = browserEnv();
/* Registration and the storage request are boot concerns beside `mount`, not
   a component's. The registered worker keeps the site installable
   (docs/specs/META.md section 9). */
void env.pwa.register();
void env.pwa.persist();

function boot(withCloud: Env): void {
  document.getElementById('boot')?.remove();
  mount(App, { target: root, props: { env: withCloud } });
}

/* `VITE_CLOUD_FAKE` and the two `VITE_SUPABASE_*` values are build-time
   literals: in `dist/` the fake's branch and chunk are dropped
   (tools/no-fake-in-prod.mjs), and so is the Supabase client's in a build
   with no sign-in configured. A `.then`, not a top-level `await`, so the
   production boot stays synchronous. */
if (import.meta.env.VITE_CLOUD_FAKE) {
  void import('./ports/fake-cloud.js')
    .then((m) => {
      /* The test build's clock and randomness are fixed, so export names, relative times
         and a draw on arrival are known. */
      const clock = queryClock(window.location.search, TEST_NOW);
      boot({ ...env, clock, random: seeded(1), cloud: m.installFakeCloud() });
    })
    .catch((err: unknown) => {
      /* An unknown `?as=` user: said on the page, so the browser suites'
         driver fails at once and names it (tests/app/driver.js). */
      const p = document.createElement('p');
      p.id = 'boot-error';
      p.setAttribute('role', 'alert');
      p.textContent = err instanceof Error ? err.message : String(err);
      document.getElementById('boot')?.remove();
      root.append(p);
    });
} else if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  /* A provider redirect is settled before mount, so the router reads the
     page the reader left, not the callback (docs/specs/FEATURES.md,
     "Account"). The client itself loads after first paint, and only for a
     reader with a stored session or a provider return until a call needs it. */
  const redirect = takeRedirect();
  /* A malformed address throws in the chunk, as before the hint, not at boot: the page
     then runs signed out. */
  let key: string | null;
  try {
    key = authKeyOf(import.meta.env.VITE_SUPABASE_URL);
  } catch {
    key = null;
  }
  boot({
    ...env,
    cloud: lazyCloud(
      () =>
        import('./ports/supabase.js').then((m) =>
          m.createCloud(
            import.meta.env.VITE_SUPABASE_URL,
            import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            redirect
          )
        ),
      key === null ? undefined : { storage: env.storage, key, redirect: redirect !== null }
    )
  });
} else {
  boot(env);
}
