// The publishable key is meant to be public. Adding a lookup needs a signed-in student; reading them needs the teacher code.
const CONFIG = {
  api: 'https://keeivmcunyygkgnnpyus.supabase.co/rest/v1/rpc/',
  login: 'https://keeivmcunyygkgnnpyus.supabase.co/functions/v1/student-login',
  helper: 'https://keeivmcunyygkgnnpyus.supabase.co/functions/v1/writing-helper',
  key: 'sb_publishable_AmwmMChGolkaBRDPe1Hosw_m10MKgkl',
  classes: ['801', '816', '905', '912'],
};
async function rpc(name, body) {
  const res = await fetch(CONFIG.api + name, {
    method: 'POST',
    headers: { apikey: CONFIG.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = new Error('HTTP ' + res.status);
    err.status = res.status;
    err.detail = await res.json().catch(() => ({}));
    throw err;
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}
