import { lazy, Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Clock3, Menu, ShieldCheck, Sparkles, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "../api/client.js";
import CartCard from "../components/CartCard.jsx";
import { Button, ErrorState, LoadingState } from "../components/UI.jsx";

const CartScene = lazy(() => import("../components/CartScene.jsx"));

const reveal = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.55 } } };

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: carts, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-carts"],
    queryFn: async () => (await api.get("/carts")).data.data,
  });
  const { data: contact } = useQuery({
    queryKey: ["public-settings"],
    queryFn: async () => (await api.get("/public/settings")).data.data,
  });
  const contactHref = contact?.contactEmail ? `mailto:${contact.contactEmail}` : contact?.contactPhone ? `tel:${contact.contactPhone}` : "/login";
  const contactLabel = contact?.contactEmail ? "Talk to our team" : contact?.contactPhone ? "Call our team" : "Sign in to get in touch";
  return (
    <div className="landing-page">
      <header className="landing-nav">
        <Link className="brand-lockup" to="/" aria-label="AMS Rentals home"><img className="h-14 w-24 object-contain sm:h-16 sm:w-28" src="/images/ams-rentals-logo.png" alt="AMS Rentals" /></Link>
        <button className="icon-button nav-menu-toggle" aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(!menuOpen)}><Menu size={22} /></button>
        <nav id="landing-menu" className={menuOpen ? "landing-links landing-links-open" : "landing-links"}>
          <a href="#carts" onClick={() => setMenuOpen(false)}>Our carts</a><a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a><a href="#benefits" onClick={() => setMenuOpen(false)}>Why VandiRent</a>
        </nav>
        <div className="nav-actions"><Link className="nav-login" to="/login">Log in</Link><Button onClick={() => document.getElementById("carts")?.scrollIntoView({ behavior: "smooth" })}>Explore Carts <ArrowRight size={16} /></Button></div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
          <div className="hero-inner">
            <motion.div className="hero-copy" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.11 } } }}>
              <motion.div className="hero-kicker" variants={reveal}><span className="kicker-star">✳</span> A better way to grow your street business</motion.div>
              <motion.h1 variants={reveal}>Rent Smarter.<br /><span>Manage Better.</span></motion.h1>
              <motion.p variants={reveal}>A smarter way to manage pushcart rentals, customers and daily collections — all in one place.</motion.p>
              <motion.div className="hero-actions" variants={reveal}><a className="button button-primary hero-cta" href="#carts">Explore Carts <ArrowRight size={17} /></a><Link className="button button-outline" to="/login">Login <ArrowUpRight size={16} /></Link></motion.div>
              <motion.div className="hero-proof" variants={reveal}><div className="proof-avatars"><span>V</span><span>ர</span><span>✓</span></div><span>Built for everyday entrepreneurs</span></motion.div>
            </motion.div>
            <div className="hero-visual">
              <div className="visual-glow" />
              <div className="visual-grid" />
              <div className="hero-scene">
                <Suspense fallback={<div className="scene-fallback" role="img" aria-label="Indian street vending pushcart illustration"><span className="fallback-roof" /><span className="fallback-body" /><span className="fallback-wheel left" /><span className="fallback-wheel right" /></div>}>
                  <CartScene />
                </Suspense>
              </div>
              <div className="floating-note note-top"><span className="note-icon note-green"><Check size={17} /></span><div><strong>Ready when you are</strong><small>Explore available carts</small></div></div>
              <div className="floating-note note-bottom"><span className="note-icon note-yellow"><WalletCards size={18} /></span><div><strong>Simple daily collections</strong><small>Keep every rupee in view</small></div></div>
              <div className="visual-stamp"><span>V</span><small>MADE FOR<br />LOCAL BUSINESS</small></div>
            </div>
          </div>
          <a className="scroll-cue" href="#carts"><span>SCROLL TO EXPLORE</span><ChevronDown size={15} /></a>
        </section>

        <section className="trust-strip"><span>Everything your rental business needs</span><div><span><ShieldCheck size={17} /> Trusted operations</span><i /><span><Clock3 size={17} /> Less paperwork</span><i /><span><Sparkles size={16} /> More time to grow</span></div></section>

        <section className="section catalog-section" id="carts">
          <div className="section-heading"><div><span className="eyebrow">THE CART COLLECTION</span><h2>Find your next<br /><em>business partner.</em></h2></div><p>Thoughtfully equipped carts to help your business get moving. Every model is managed directly by our team.</p></div>
          {isLoading ? <LoadingState label="Loading available cart models…" /> : isError ? <ErrorState error={error} onRetry={refetch} /> : carts?.length ? <div className="catalog-grid">{carts.slice(0, 4).map((cart, index) => <CartCard key={cart._id} cart={cart} index={index} />)}</div> : <div className="public-empty"><span>✳</span><strong>Our catalogue is being prepared.</strong><p>Check back soon or get in touch to learn about cart availability.</p></div>}
          {carts?.length > 4 && <div className="catalog-more"><span>Showing {Math.min(carts.length, 4)} of {carts.length} carts</span><Link to="/login">Manage inventory <ArrowRight size={16} /></Link></div>}
        </section>

        <section className="how-section" id="how-it-works">
          <div className="section how-inner"><div className="how-intro"><span className="eyebrow eyebrow-light">SIMPLE BY DESIGN</span><h2>From first hello<br />to first sale.</h2><p>No complicated paperwork. Just a clear path to getting your business on wheels.</p><Link className="button button-light" to="/login">Get started <ArrowRight size={16} /></Link></div>
            <div className="steps-grid">{[{ number: "01", title: "Choose your cart", copy: "Find the setup that suits your menu, your market and your ambition.", icon: "⌕" }, { number: "02", title: "Meet your manager", copy: "We help you get set up, understand the terms and hit the ground running.", icon: "↗" }, { number: "03", title: "Focus on your business", copy: "Track collections and stay on top of the details, all from one place.", icon: "✳" }].map((step) => <motion.article key={step.number} className="step-card" whileHover={{ y: -4 }}><span className="step-icon">{step.icon}</span><span className="step-number">{step.number}</span><h3>{step.title}</h3><p>{step.copy}</p></motion.article>)}</div>
          </div>
        </section>

        <section className="section benefits-section" id="benefits"><div className="benefits-heading"><span className="eyebrow">MORE THAN A RENTAL</span><h2>Good business<br /><em>runs on clarity.</em></h2></div><div className="benefits-list">{[{ title: "Know what’s happening", copy: "See your carts, customers and collections without chasing paperwork.", icon: "◉" }, { title: "Every payment accounted for", copy: "Keep a clear record of what’s due, what’s paid and what comes next.", icon: "↗" }, { title: "Support that gets it", copy: "A team that understands the hard work behind a growing local business.", icon: "♡" }].map((item) => <div className="benefit-row" key={item.title}><span className="benefit-icon">{item.icon}</span><div><h3>{item.title}</h3><p>{item.copy}</p></div><ArrowUpRight size={18} /></div>)}</div></section>

        <section className="contact-banner"><div><span className="eyebrow eyebrow-light">HAVE A QUESTION?</span><h2>Let’s get your business<br />rolling.</h2><p>{contact?.contactPhone || contact?.contactEmail ? "Talk to our team to learn more about the right cart for you." : "Sign in to connect with your VandiRent manager."}</p>{contact?.contactPhone && <a className="contact-detail" href={`tel:${contact.contactPhone}`}>{contact.contactPhone}</a>}{contact?.contactEmail && <a className="contact-detail" href={`mailto:${contact.contactEmail}`}>{contact.contactEmail}</a>}</div><a className="button button-light" href={contactHref}>{contactLabel} <ArrowUpRight size={16} /></a></section>
      </main>
      <footer className="landing-footer"><Link className="brand-lockup" to="/" aria-label="AMS Rentals home"><img className="h-14 w-24 object-contain sm:h-16 sm:w-28" src="/images/ams-rentals-logo.png" alt="AMS Rentals" /></Link><span>Made for the people who make the streets come alive.</span><div><a href="#carts">Explore</a><Link to="/login">Log in</Link><span>© {new Date().getFullYear()} VandiRent</span></div></footer>
    </div>
  );
}
