'use client';
import { useRouter } from 'next/navigation';

export default function Footer() {
  const router = useRouter();
  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="logo">
              <span className="logo-mark">E</span>
              <span className="logo-text"><b>Enz Arcade</b><small>by enzdevelopers</small></span>
            </div>
            <p>Indie games, game jams aur a community of passionate developers. Build, share aur play — sb kuch ek jagah par.</p>
            <div className="footer-socials">
              <a className="icon-btn" href="#">𝕏</a>
              <a className="icon-btn" href="#">▶</a>
              <a className="icon-btn" href="#">💬</a>
              <a className="icon-btn" href="#">📸</a>
            </div>
          </div>
          <div className="footer-col"><h5>Platform</h5>
            <a onClick={() => router.push('/browse')}>Browse Games</a>
            <a onClick={() => router.push('/jams')}>Game Jams</a>
            <a onClick={() => router.push('/community')}>Community</a>
            <a href="#">Blog</a>
          </div>
          <div className="footer-col"><h5>For Devs</h5>
            <a onClick={() => router.push('/upload')}>Upload Game</a>
            <a onClick={() => router.push('/dashboard')}>Dashboard</a>
            <a href="#">Dev Docs</a><a href="#">API</a>
          </div>
          <div className="footer-col"><h5>Company</h5>
            <a href="#">About</a><a href="#">Careers</a><a href="#">Press</a><a href="#">Contact</a>
          </div>
          <div className="footer-col"><h5>Legal</h5>
            <a href="#">Terms</a><a href="#">Privacy</a><a href="#">Cookies</a><a href="#">DMCA</a>
          </div>
        </div>
        <div className="footer-bot">
          <span>© 2026 enzdevelopers. Made with ♥ for indie creators.</span>
          <span>v1.0 • All systems operational 🟢</span>
        </div>
      </div>
    </footer>
  );
}
