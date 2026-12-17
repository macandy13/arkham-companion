import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel-decorative/latin-700.css';
import './home_title.css';

/**
 * Four tentacles rising from under the title's lower edge and curling inwards (our own drawing, in
 * the title's 640 × 260 box), outer and inner on each side.
 */
const TENTACLES =
  'M136.9 258.4L138 254.7L139.1 251.1L140.1 247.4L140.9 243.7L141.6 239.9L142.3 236.1L142.8 232.4L143.2 228.6L143.5 224.8L143.7 220.9L143.7 217.1L143.7 213.3L143.4 209.5L143.1 205.7L142.6 202L142 198.2L141.2 194.5L140.3 190.9L139.2 187.2L137.9 183.7L136.5 180.2L134.9 176.8L133.2 173.5L131.3 170.3L129.2 167.2L126.9 164.2L124.5 161.4L121.8 158.8L119.1 156.3L116.1 154L113 152L109.8 150.2L106.4 148.6L102.9 147.4L99.4 146.4L95.7 145.8L92 145.5L88.3 145.5L84.6 145.9L81 146.7L77.5 147.9L74.1 149.4L70.9 151.4L68 153.7L65.3 156.4L63.1 159.3L61.2 162.6L59.8 166.1L58.9 169.8L58.5 173.6L58.7 177.4L59.5 181.2L61 184.8L63 188.1L65.5 191.1L68.6 193.6L72.1 195.4L75.9 196.6L79.9 197.1L83.9 196.7L84 197.9L79.7 198.5L75.4 198.3L71.2 197.3L67.2 195.4L63.6 192.9L60.4 189.8L57.9 186.2L55.9 182.2L54.6 177.9L54 173.4L54.1 168.9L54.8 164.4L56.1 160L58.1 155.9L60.5 152L63.5 148.5L66.8 145.3L70.5 142.6L74.5 140.3L78.8 138.5L83.2 137.1L87.7 136.1L92.3 135.6L97 135.6L101.6 135.9L106.2 136.7L110.7 137.9L115 139.4L119.3 141.2L123.4 143.4L127.3 145.8L131.1 148.5L134.7 151.4L138 154.6L141.2 157.9L144.2 161.5L147 165.1L149.5 168.9L151.9 172.9L154.1 176.9L156.1 181L157.9 185.2L159.5 189.5L160.9 193.8L162.1 198.2L163.2 202.6L164.1 207.1L164.9 211.6L165.5 216.1L166 220.6L166.3 225.1L166.4 229.6L166.5 234.1L166.4 238.7L166.2 243.2L165.8 247.7L165.3 252.2L164.7 256.7L164 261.2L163.1 265.6Z M476.9 265.6L476 261.2L475.3 256.7L474.7 252.2L474.2 247.7L473.9 243.2L473.7 238.6L473.6 234.1L473.6 229.6L473.8 225.1L474.1 220.5L474.6 216L475.2 211.5L475.9 207.1L476.9 202.6L478 198.2L479.2 193.8L480.7 189.5L482.3 185.2L484.1 181L486.1 176.9L488.2 172.9L490.6 168.9L493.2 165.1L496 161.5L498.9 157.9L502.1 154.6L505.5 151.5L509.1 148.5L512.8 145.8L516.8 143.4L520.9 141.3L525.2 139.4L529.5 137.9L534 136.8L538.6 136L543.2 135.7L547.9 135.7L552.5 136.2L557 137.2L561.4 138.6L565.7 140.4L569.7 142.7L573.4 145.5L576.7 148.6L579.7 152.2L582.1 156L584 160.2L585.4 164.5L586.1 169L586.1 173.5L585.5 178L584.2 182.3L582.3 186.3L579.7 190L576.5 193.1L572.9 195.6L568.9 197.4L564.7 198.4L560.4 198.6L556.1 198L556.2 196.8L560.3 197.2L564.2 196.7L568 195.6L571.5 193.7L574.6 191.2L577.2 188.3L579.2 184.9L580.6 181.4L581.4 177.6L581.6 173.8L581.3 170L580.4 166.3L579 162.8L577.1 159.5L574.8 156.5L572.2 153.8L569.3 151.5L566.1 149.6L562.7 148L559.2 146.8L555.6 146L551.9 145.6L548.2 145.5L544.5 145.8L540.8 146.5L537.2 147.4L533.8 148.7L530.4 150.2L527.2 152L524.1 154.1L521.1 156.3L518.3 158.8L515.7 161.4L513.3 164.3L511 167.2L508.9 170.3L506.9 173.5L505.2 176.8L503.6 180.2L502.2 183.7L500.9 187.3L499.8 190.9L498.9 194.5L498.1 198.2L497.5 202L497 205.7L496.6 209.5L496.4 213.3L496.3 217.1L496.4 221L496.6 224.8L496.8 228.6L497.2 232.4L497.8 236.2L498.4 239.9L499.1 243.7L500 247.4L500.9 251.1L502 254.8L503.1 258.4Z M84.5 257.7L85.8 255.8L86.9 253.8L88.1 251.8L89.2 249.8L90.2 247.7L91.2 245.6L92.1 243.5L93 241.4L93.8 239.2L94.5 237L95.2 234.8L95.8 232.6L96.4 230.4L96.9 228.1L97.3 225.9L97.6 223.6L97.9 221.3L98 219L98.1 216.8L98.1 214.5L98 212.2L97.8 210L97.5 207.7L97.1 205.5L96.6 203.3L95.9 201.1L95.2 199L94.3 196.9L93.4 194.9L92.3 193L91.1 191.1L89.7 189.3L88.3 187.6L86.7 186L85 184.5L83.2 183.2L81.3 182L79.3 181L77.3 180.2L75.1 179.5L72.9 179.1L70.7 178.9L68.5 178.9L66.2 179.1L64 179.6L61.9 180.3L59.8 181.2L57.9 182.5L56.2 183.9L54.6 185.5L53.3 187.4L52.2 189.4L51.4 191.6L51 193.9L50.9 196.2L51.1 198.5L51.8 200.8L52.8 202.9L54.1 204.9L55.8 206.5L55 207.4L53 205.7L51.4 203.6L50.1 201.3L49.2 198.8L48.7 196.2L48.7 193.5L49 190.9L49.7 188.3L50.7 185.8L52.1 183.4L53.8 181.3L55.8 179.4L58 177.8L60.4 176.4L62.9 175.3L65.5 174.4L68.2 173.9L71 173.7L73.7 173.7L76.5 174L79.2 174.5L81.9 175.3L84.4 176.3L86.9 177.6L89.3 179L91.6 180.6L93.7 182.3L95.7 184.2L97.6 186.3L99.4 188.4L101 190.7L102.4 193L103.7 195.4L104.9 197.9L106 200.5L106.9 203.1L107.7 205.7L108.4 208.4L108.9 211.1L109.3 213.8L109.7 216.5L109.9 219.2L110 221.9L110 224.6L109.9 227.3L109.7 230.1L109.5 232.8L109.1 235.4L108.7 238.1L108.2 240.8L107.6 243.4L107 246L106.3 248.6L105.5 251.2L104.6 253.8L103.7 256.3L102.8 258.9L101.7 261.4L100.6 263.8L99.5 266.3Z M540.5 266.3L539.4 263.8L538.3 261.3L537.3 258.8L536.3 256.3L535.4 253.8L534.5 251.2L533.8 248.6L533 246L532.4 243.4L531.8 240.7L531.3 238.1L530.9 235.4L530.6 232.7L530.3 230L530.2 227.3L530.1 224.6L530.1 221.9L530.2 219.2L530.4 216.4L530.7 213.7L531.2 211L531.7 208.3L532.4 205.7L533.2 203.1L534.1 200.5L535.2 197.9L536.4 195.4L537.7 193L539.2 190.7L540.8 188.4L542.5 186.3L544.4 184.2L546.4 182.3L548.6 180.6L550.8 179L553.2 177.6L555.7 176.3L558.3 175.3L560.9 174.6L563.7 174L566.4 173.7L569.2 173.7L571.9 174L574.6 174.5L577.3 175.3L579.8 176.4L582.2 177.8L584.3 179.5L586.3 181.4L588 183.5L589.4 185.8L590.4 188.3L591.1 190.9L591.5 193.6L591.4 196.3L590.9 198.9L590 201.4L588.7 203.7L587 205.7L585.1 207.5L584.3 206.6L586 204.9L587.3 203L588.3 200.9L589 198.6L589.2 196.3L589.1 193.9L588.7 191.7L587.9 189.5L586.9 187.5L585.5 185.6L584 183.9L582.2 182.5L580.3 181.3L578.2 180.3L576.1 179.6L573.9 179.1L571.7 178.9L569.4 178.9L567.2 179.1L565 179.6L562.9 180.2L560.8 181L558.8 182.1L556.9 183.2L555.1 184.6L553.4 186L551.9 187.6L550.4 189.3L549.1 191.1L547.8 193L546.7 194.9L545.8 196.9L544.9 199L544.1 201.1L543.5 203.3L543 205.5L542.6 207.7L542.3 210L542.1 212.2L542 214.5L541.9 216.8L542 219L542.2 221.3L542.4 223.6L542.8 225.9L543.2 228.1L543.6 230.4L544.2 232.6L544.8 234.8L545.5 237L546.3 239.2L547.1 241.4L547.9 243.5L548.9 245.6L549.8 247.7L550.9 249.8L551.9 251.8L553.1 253.8L554.2 255.8L555.5 257.7Z';

/** The suckers along the tentacles' inner sides, one ellipse each. */
const SUCKERS =
  'M160.6 241.5A3.4 2.4 -84 1 0 161.3 234.7A3.4 2.4 -84 1 0 160.6 241.5ZM160.8 219.4A3.1 2.2 -93 1 0 160.5 213.3A3.1 2.2 -93 1 0 160.8 219.4ZM157.2 197.5A2.7 1.9 -103 1 0 156 192.2A2.7 1.9 -103 1 0 157.2 197.5ZM149.5 176.7A2.4 1.7 -115 1 0 147.4 172.4A2.4 1.7 -115 1 0 149.5 176.7ZM136.9 158.3A2.1 1.5 -131 1 0 134.2 155.2A2.1 1.5 -131 1 0 136.9 158.3ZM119.4 144.5A1.7 1.2 -150 1 0 116.4 142.8A1.7 1.2 -150 1 0 119.4 144.5ZM98.1 138A1.4 1 -173 1 0 95.3 137.7A1.4 1 -173 1 0 98.1 138ZM76.2 141.6A1.1 0.8 -201 1 0 74.1 142.4A1.1 0.8 -201 1 0 76.2 141.6ZM59.7 156A0.9 0.6 -235 1 0 58.7 157.4A0.9 0.6 -235 1 0 59.7 156ZM55.5 177.2A0.6 0.4 -276 1 0 55.6 178.3A0.6 0.4 -276 1 0 55.5 177.2ZM479.4 241.5A3.4 2.4 -96 1 0 478.7 234.7A3.4 2.4 -96 1 0 479.4 241.5ZM479.3 219.3A3.1 2.2 -87 1 0 479.6 213.2A3.1 2.2 -87 1 0 479.3 219.3ZM482.9 197.5A2.7 1.9 -77 1 0 484.1 192.2A2.7 1.9 -77 1 0 482.9 197.5ZM490.7 176.7A2.4 1.7 -64 1 0 492.7 172.4A2.4 1.7 -64 1 0 490.7 176.7ZM503.3 158.3A2.1 1.5 -49 1 0 506 155.2A2.1 1.5 -49 1 0 503.3 158.3ZM520.8 144.6A1.7 1.2 -30 1 0 523.8 142.8A1.7 1.2 -30 1 0 520.8 144.6ZM542.1 138.1A1.4 1 -7 1 0 544.9 137.8A1.4 1 -7 1 0 542.1 138.1ZM563.9 141.7A1.1 0.8 21 1 0 566.1 142.5A1.1 0.8 21 1 0 563.9 141.7ZM580.5 156.1A0.9 0.6 55 1 0 581.5 157.5A0.9 0.6 55 1 0 580.5 156.1ZM584.7 177.3A0.6 0.4 96 1 0 584.5 178.5A0.6 0.4 96 1 0 584.7 177.3ZM101.5 252A2.2 1.5 -69 1 0 103.1 248A2.2 1.5 -69 1 0 101.5 252ZM105.2 239.3A1.9 1.4 -76 1 0 106.1 235.5A1.9 1.4 -76 1 0 105.2 239.3ZM107.1 226.1A1.7 1.2 -85 1 0 107.3 222.7A1.7 1.2 -85 1 0 107.1 226.1ZM106.6 212.8A1.5 1.1 -96 1 0 106.3 209.8A1.5 1.1 -96 1 0 106.6 212.8ZM103.4 199.9A1.3 1 -110 1 0 102.5 197.4A1.3 1 -110 1 0 103.4 199.9ZM96.8 188.3A1.1 0.8 -126 1 0 95.5 186.4A1.1 0.8 -126 1 0 96.8 188.3ZM86.9 179.4A0.9 0.7 -147 1 0 85.3 178.3A0.9 0.7 -147 1 0 86.9 179.4ZM74.3 175A0.8 0.5 -172 1 0 72.8 174.8A0.8 0.5 -172 1 0 74.3 175ZM61.2 177A0.6 0.4 -201 1 0 60.1 177.5A0.6 0.4 -201 1 0 61.2 177ZM51.5 185.8A0.4 0.3 -237 1 0 51.1 186.5A0.4 0.3 -237 1 0 51.5 185.8ZM538.5 251.9A2.2 1.5 -111 1 0 537 247.9A2.2 1.5 -111 1 0 538.5 251.9ZM534.8 239.2A1.9 1.4 -104 1 0 533.9 235.5A1.9 1.4 -104 1 0 534.8 239.2ZM533 226.1A1.7 1.2 -95 1 0 532.7 222.6A1.7 1.2 -95 1 0 533 226.1ZM533.5 212.8A1.5 1.1 -84 1 0 533.8 209.8A1.5 1.1 -84 1 0 533.5 212.8ZM536.7 199.9A1.3 1 -70 1 0 537.6 197.4A1.3 1 -70 1 0 536.7 199.9ZM543.3 188.3A1.1 0.8 -54 1 0 544.7 186.4A1.1 0.8 -54 1 0 543.3 188.3ZM553.2 179.4A0.9 0.7 -33 1 0 554.8 178.3A0.9 0.7 -33 1 0 553.2 179.4ZM565.8 175A0.8 0.5 -8 1 0 567.3 174.8A0.8 0.5 -8 1 0 565.8 175ZM578.9 177.1A0.6 0.4 21 1 0 580 177.5A0.6 0.4 21 1 0 578.9 177.1ZM588.6 185.8A0.4 0.3 57 1 0 589 186.6A0.4 0.3 57 1 0 588.6 185.8Z';

/** The ribbon under the name: its dark backing, its brass face, and the two folded ends. */
const RIBBON_BACKING = 'M168 168 L200 160 H440 L472 168 L440 176 V194 H200 V176 Z';
const RIBBON_FACE = 'M184 168 L206 162 H434 L456 168 L434 192 H206 Z';
const RIBBON_FOLDS = 'M168 168 L206 162 V192 Z M472 168 L434 162 V192 Z';

/** The brass arch over the name, a heavy outer line and a faint inner one, meeting at a star. */
const ARCH_OUTER = 'M120 58 C200 30 250 52 320 34 C390 52 440 30 520 58';
const ARCH_INNER = 'M150 52 C230 36 270 50 320 40 C370 50 410 36 490 52';
/** The four-pointed star in a dark disc at the arch's peak. */
const STAR = 'M0 -10 L2.4 -2.4 L10 0 L2.4 2.4 L0 10 L-2.4 2.4 L-10 0 L-2.4 -2.4 Z';

/**
 * The home screen's title (MD.3b, design language "Screens"): ARKHAM in worn bone capitals under
 * a brass arch with a star, on a ribbon reading COMPANION, with tentacles rising behind it.
 * It is in the spirit of the game's boxes, not a copy of their logo, which the fan policy does not
 * license. The name stays the same in every language, so its words are not translated; the screen
 * reader reads the app's title. Colours, type and the wear come from home_title.css; ids are
 * fixed because the title appears once on any screen (`AppTitle`).
 */
function HomeTitle() {
  const { t } = useTranslation();
  return (
    <svg id="home-title" viewBox="0 0 640 260" role="img" aria-label={t('app.title')}>
      <defs>
        <linearGradient id="home-title-bone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" />
          <stop offset="0.55" />
          <stop offset="1" />
        </linearGradient>
        <linearGradient id="home-title-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" />
          <stop offset="0.5" />
          <stop offset="1" />
        </linearGradient>
        <linearGradient id="home-title-flesh" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" />
          <stop offset="1" />
        </linearGradient>
        <linearGradient id="home-title-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.7" />
          <stop offset="1" />
        </linearGradient>
        {/* The tentacles fade out towards the strip's foot instead of ending at a cut. */}
        <mask id="home-title-sink">
          <rect width="640" height="260" />
        </mask>
        {/* Worn print: a jitter on the letters' edges and specks where the ink is gone. */}
        <filter id="home-title-worn" x="-5%" y="-10%" width="110%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" result="jitter" />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.32"
            numOctaves="2"
            seed="3"
            result="specks"
          />
          <feColorMatrix
            in="specks"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 10.6"
            result="holes"
          />
          <feComposite in="jitter" in2="holes" operator="in" />
        </filter>
        <filter id="home-title-glow">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <ellipse data-part="shadow" cx="320" cy="122" rx="270" ry="70" />
      <g data-part="tentacles">
        <path d={TENTACLES} />
        <path data-part="suckers" d={SUCKERS} />
      </g>
      <path data-part="arch" d={ARCH_OUTER} />
      <path data-part="arch-inner" d={ARCH_INNER} />
      <g data-part="mark" transform="translate(320 34)">
        <circle r="15" />
        <path d={STAR} />
      </g>
      <text data-part="name" x="320" y="146" aria-hidden="true">
        Arkham
      </text>
      <path data-part="ribbon-backing" d={RIBBON_BACKING} />
      <path data-part="ribbon" d={RIBBON_FACE} />
      <path data-part="ribbon-folds" d={RIBBON_FOLDS} />
      <text data-part="ribbon-text" x="320" y="183" aria-hidden="true">
        Companion
      </text>
    </svg>
  );
}

/**
 * The app's one title treatment (MI.15b): `HomeTitle` as the screen's heading with a line under
 * its foot, laid on the table. Home, its welcome page and the loading screen all open with it, so
 * the app's name has one face; `line` is home's tagline or the loading screen's word.
 */
export function AppTitle({ line }: { line: ReactNode }) {
  return (
    <hgroup data-part="app-title">
      <h1>
        <HomeTitle />
      </h1>
      <p>{line}</p>
    </hgroup>
  );
}
