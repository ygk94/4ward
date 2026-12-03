// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Pied de page de l'accueil : liens vers les rubriques, avertissement (testnet, pas un conseil
// en investissement), équipe et droits. Uniquement des faits : pas de pages Terms / Privacy tant qu'elles n'existent pas.
import { BRAND } from '../shared/config'
import { go, goSection } from '../shared/router'

export function Footer() {
  return (
    <footer className="site-foot">
      <div className="foot-top">
        <div className="foot-brand">
          <p className="foot-word">
            {BRAND.slice(0, 1)}
            <i>{BRAND.slice(1)}</i>
          </p>
          <p className="muted small">FX hedging for SMEs, on Stellar.</p>
        </div>
        <nav className="foot-links" aria-label="Footer">
          <div>
            <p className="foot-h">Product</p>
            <button className="link" onClick={() => go('/protect')}>
              Get protected
            </button>
            <button className="link" onClick={() => go('/invest')}>
              Invest
            </button>
            <button className="link" onClick={() => go('/invest/risk')}>
              Risk lab
            </button>
          </div>
          <div>
            <p className="foot-h">Learn</p>
            <button className="link" onClick={() => goSection('about')}>
              About
            </button>
            <button className="link" onClick={() => goSection('faq')}>
              FAQ
            </button>
          </div>
          <div>
            <p className="foot-h">Built with</p>
            <span>Stellar · Soroban</span>
            <span>Reflector oracle</span>
            <span>Freighter</span>
          </div>
        </nav>
      </div>

      <div className="foot-legal">
        <p>
          <b>Testnet only.</b> {BRAND} is a hackathon MVP running on Stellar testnet: the USDC used here is test money and
          nothing real is at stake. Nothing on this site is financial or investment advice. The smart contracts are
          experimental and not deployed on mainnet.
        </p>
        <div className="foot-bottom">
          <span>© 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved.</span>
          <span>HackMeridian · Lisbon · 2026</span>
        </div>
      </div>
    </footer>
  )
}
