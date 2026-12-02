import { Link } from "react-router-dom";

const columns = [
  { title: "Shop", links: ["Shoes", "Bags", "Tech", "Home", "Clothing", "Accessories"], to: (c) => `/?cat=${c}` },
  { title: "Help", links: ["Payments", "Shipping", "Cancellation & returns", "FAQ"] },
  { title: "Company", links: ["About us", "Careers", "Press"] },
  { title: "Policy", links: ["Terms of use", "Privacy", "Security", "Return policy"] },
];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-in">
        {columns.map((col) => (
          <div key={col.title}>
            <h4>{col.title}</h4>
            <ul>
              {col.links.map((l) => (
                <li key={l}>{col.to ? <Link to={col.to(l)}>{l}</Link> : <span>{l}</span>}</li>
              ))}
            </ul>
          </div>
        ))}
        <div className="footer-contact">
          <h4>Contact us</h4>
          <p>WhatsApp · +1 202-918-2132</p>
          <p>Call us · +1 202-918-2132</p>
          <h4 style={{ marginTop: 18 }}>Get the app</h4>
          <div className="stores">
            <span className="store">App Store</span>
            <span className="store">Google Play</span>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="wrap">
          <span className="logo">Shopin<i /></span>
          <span>Free delivery on every order · Easy returns</span>
          <span>© 2026 Shopin</span>
        </div>
      </div>
    </footer>
  );
}
