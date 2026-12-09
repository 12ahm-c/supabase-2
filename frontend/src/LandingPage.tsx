import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="landing-page">
      <div className="orbit-art" aria-hidden="true">
        <svg viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="orbOrangeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff4d6" />
              <stop offset="28%" stopColor="#ff9a32" />
              <stop offset="55%" stopColor="#ff6a18" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#ff6a18" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="orbBlueGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#dbeeff" />
              <stop offset="32%" stopColor="#659ef8" />
              <stop offset="65%" stopColor="#427ce8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#427ce8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path className="orbit" d="M165 82C210 -40 430 -35 550 165S475 430 330 435" />
          <path className="orbit dim-orbit" d="M165 82C130 155 145 198 175 218S440 310 550 165" />
          <path className="orbit blue-orbit" d="M40 190C105 222 140 226 175 218S390 295 512 118" />
          <path className="orbit dim-orbit" d="M95 340C205 210 355 245 505 340" />
          <path className="orbit blue-orbit" d="M485 -30C555 80 545 240 475 445" />
          <circle cx="165" cy="82" r="28" fill="url(#orbOrangeGlow)" />
          <circle cx="165" cy="82" r="7.5" fill="#ffd28e" />
          <circle cx="175" cy="218" r="22" fill="url(#orbBlueGlow)" />
          <circle cx="175" cy="218" r="6.5" fill="#7fb0ff" />
          <circle cx="512" cy="118" r="22" fill="url(#orbBlueGlow)" />
          <circle cx="512" cy="118" r="6" fill="#89b8ff" />
          <circle cx="485" cy="368" r="3" fill="#5e90e6" opacity="0.65" />
        </svg>
      </div>

      <div className="landing-inner">
        <section className="landing-hero">
          <div className="hero-copy">
            <p className="hero-kicker">YOUR IDEAS. YOUR DEFENSE. YOUR CONFIDENCE.</p>
            <h1>
              Give your idea
              <br />
              the questions
              <br />
              it deserves.
            </h1>
            <p className="hero-description">
              See what your project claims, what supports it, and what still needs proof — then practise how to defend it.
            </p>
            <Link className="hero-cta" to="/projects/new">
              Start with your project <span aria-hidden="true">→</span>
            </Link>
            <Link className="approach-link" to="/privacy">
              Explore the approach
            </Link>
          </div>
        </section>

        <section className="landing-mid">
          <div className="integrity-preview">
            <div className="preview-heading">
              <span>INTEGRITY MAP / CONCEPT PREVIEW</span>
              <small>Illustrative concept — not your data</small>
            </div>
            <div className="map-art">
              <svg viewBox="0 0 900 200" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="claimEvidence" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#ff943a" />
                    <stop offset="55%" stopColor="#d99384" />
                    <stop offset="100%" stopColor="#5d93ee" />
                  </linearGradient>
                  <linearGradient id="evidenceAssumption" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#5d93ee" />
                    <stop offset="55%" stopColor="#8c92bc" />
                    <stop offset="100%" stopColor="#ffaa46" />
                  </linearGradient>
                </defs>
                <path className="map-wave" d="M-10 92C140 15 215 155 360 115S545 55 660 95s160 55 260-35" />
                <path className="map-wave second" d="M-10 142C155 48 250 185 380 140s165-55 270-15 170 55 270-20" />
                <path className="map-wave third" d="M-10 115C145 28 235 135 370 125S555 72 670 112s165 42 250-30" />
                <path className="link-line warm" d="M196 58C285 58 315 80 404 80" />
                <path className="link-line cool" d="M496 80C585 80 615 58 704 58" />
              </svg>
              <div className="map-nodes">
                <div className="map-node claim">
                  <span className="node-icon">
                    <svg viewBox="0 0 48 56">
                      <path d="M10 4h19l10 10v38H10zM29 4v11h10M16 25h17M16 32h17M16 39h13" />
                    </svg>
                  </span>
                  <b>CLAIM</b>
                  <span>Faster local delivery</span>
                </div>
                <div className="map-node evidence">
                  <span className="node-icon bars">
                    <svg viewBox="0 0 56 56">
                      <path d="M11 43V32h7v11zm14 0V22h7v21zm14 0V12h7v31z" />
                    </svg>
                  </span>
                  <b>EVIDENCE</b>
                  <span>Pilot results</span>
                </div>
                <div className="map-node assumption">
                  <span className="node-icon">?</span>
                  <b>ASSUMPTION</b>
                  <span>Repeat demand</span>
                </div>
              </div>
            </div>
            <div className="preview-status">
              <span>
                <i />
                SUPPORTED
              </span>
              <span>
                <i />
                NEEDS REVIEW
              </span>
              <span>
                <i />
                TO TEST
              </span>
            </div>
          </div>

          <aside className="hero-aside" aria-label="Ideas understood, decisions stronger">
            <span>IDEAS</span>
            <span>UNDERSTOOD</span>
            <span>DECISIONS</span>
            <span>STRONGER</span>
            <i />
          </aside>
        </section>

        <section className="steps-strip">
          <div>
            <b>1</b>
            <span>Map the idea</span>
          </div>
          <div>
            <b>2</b>
            <span>Challenge the assumptions</span>
          </div>
          <div>
            <b>3</b>
            <span>Defend with confidence</span>
          </div>
        </section>
      </div>
    </div>
  );
}
