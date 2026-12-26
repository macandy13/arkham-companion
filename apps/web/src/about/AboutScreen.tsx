import { useTranslation } from 'react-i18next';
import { assertNever } from '@arkham/util';
import { useAppBar } from '../screens/AppBar';
import { REPOSITORY_URL, type BuildInfo, type Deployment } from './buildInfo';
import './about.css';

/** How many of the commit's hex digits name it, as GitHub shortens it. */
const SHORT_COMMIT_LENGTH = 7;

/**
 * Route `/about`, opened from the app's menus: which build is running (its version, the commit it
 * was built from, when, and where it is deployed), so the players can tell the live app from a
 * pull request's preview and an older copy the service worker still holds. It ends with the
 * notice that the app is an unofficial fan project, with the publisher's copyright credit, which
 * the fan content policy requires for using the game's names; card art is never bundled, only
 * fetched from ArkhamDB on the device. Written like the Settings form: a label in spaced capitals
 * per row.
 */
export function AboutScreen({ build }: { readonly build: BuildInfo }) {
  const { t, i18n } = useTranslation();
  useAppBar({
    title: t('about.title'),
    subtitle: t('appBar.about'),
    up: '/',
    heading: true,
    returns: true,
  });
  return (
    <div id="about">
      <section aria-labelledby="about-build">
        <h2 id="about-build">{t('about.thisBuild')}</h2>
        <dl>
          <dt>{t('about.version')}</dt>
          <dd>{build.version}</dd>
          <dt>{t('about.commit')}</dt>
          <dd>
            {build.commit ? (
              <a href={`${REPOSITORY_URL}/commit/${build.commit}`}>
                {build.commit.slice(0, SHORT_COMMIT_LENGTH)}
              </a>
            ) : (
              t('about.unknownCommit')
            )}
          </dd>
          <dt>{t('about.builtAt')}</dt>
          <dd>
            <time dateTime={build.builtAt.toISOString()}>
              {build.builtAt.toLocaleString(i18n.resolvedLanguage, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </time>
          </dd>
          <dt>{t('about.deployment')}</dt>
          <dd>
            <DeploymentName deployment={build.deployment} />
          </dd>
        </dl>
      </section>
      <section aria-labelledby="about-fan-project">
        <h2 id="about-fan-project">{t('about.fanProject')}</h2>
        <p>{t('about.unofficial')}</p>
        <p>{t('about.copyright')}</p>
      </section>
    </div>
  );
}

/** Names where the build is served; a preview links its pull request. */
function DeploymentName({ deployment }: { readonly deployment: Deployment }) {
  const { t } = useTranslation();
  switch (deployment.kind) {
    case 'live':
      return t('about.live');
    case 'local':
      return t('about.local');
    case 'preview':
      return (
        <a href={`${REPOSITORY_URL}/pull/${deployment.pullRequest}`}>
          {t('about.preview', { number: deployment.pullRequest })}
        </a>
      );
    default:
      return assertNever(deployment);
  }
}
