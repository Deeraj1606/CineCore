const { beforeUserCreated, beforeUserSignedIn } = require('firebase-functions/v2/identity');

/**
 * Attaches the `role: 'authenticated'` custom claim required by Supabase
 * Third-Party Auth so Firebase ID tokens run under Postgres `authenticated`
 * role instead of `anon`, enabling owner-scoped RLS on cinecore_projects,
 * cinecore_media, cinecore_project_snapshots, and storage.objects.
 *
 * Deploy after upgrading the Firebase project to Blaze (Identity Platform):
 *   npx -y firebase-tools@latest deploy --only functions
 */
exports.beforecreated = beforeUserCreated(() => {
  return {
    customClaims: {
      role: 'authenticated',
    },
  };
});

exports.beforesignedin = beforeUserSignedIn(() => {
  return {
    customClaims: {
      role: 'authenticated',
    },
  };
});
