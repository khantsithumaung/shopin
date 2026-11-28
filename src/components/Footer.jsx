import { Link } from "react-router-dom";

const popular = ["Shoes", "Bags", "Tech", "Home", "Clothing", "Accessories"];
const service = ["About us", "Terms & conditions", "FAQ", "Privacy policy", "Returns & refunds"];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-in">
        <div>
          <div className="logo logo-light">Shopin</div>
          <h4>Contact us</h4>
          <p>WhatsApp<br />+1 202-918-2132</p>
          <p>Call us<br />+1 202-918-2132</p>
          <h4>Download app</h4>
          <div className="stores">
            <span className="store">App Store</span>
            <span className="store">Google Play</span>
          </div>
        </div>
        <div>
          <h4>Most popular categories</h4>
          <ul>
            {popular.map((c) => (
              <li key={c}><Link to={`/?cat=${c}`}>{c}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Customer services</h4>
          <ul>
            {service.map((s) => (
              <li key={s}><span>{s}</span></li>
            ))}
          </ul>
        </div>
      </div>
      <p className="copy">© 2026 Shopin. All rights reserved.</p>
    </footer>
  );
}
