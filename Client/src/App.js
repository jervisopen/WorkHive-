import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import { FiSearch, FiChevronDown } from "react-icons/fi";
import Navbar from "./Components/Navbar";
import GoToTop from "./Components/GoToTop";
import Footer from "./Components/Footer";
import { UserContext } from "./Routing";
import { FilterJobs, useJobContext } from "./context/jobcontext";
import { CATEGORIES, sameCategory } from "./Helpers/categories";
import { shortCategory } from "./Helpers/categoryColor";
import JobRail from "./Components/JobRail";
import { FlapBoardSection } from "./Components/FlapBoard";
import PixelArt from "./Components/PixelArt";
import Reveal from "./motion/Reveal";
import { useTheme } from "./theme";


// One-word chip names so every category fits on one row.
const CHIP_LABEL = {
  "Writing & Translation": "Writing",
  "Programming & Development": "Programming",
  "Administrative & Secretarial": "Admin",
  "Design & Art": "Design",
  "Business & Finance": "Business",
  "Sales & Marketing": "Marketing",
};

const Home = () => {
  const { dispatch } = useContext(UserContext);
  const { jobs, isLoading, isError, getJobs } = useJobContext();
  const navigate = useNavigate();

  // Signed-in visitors get a greeting (the API answers 401 otherwise).
  const [username, setUsername] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch((process.env.REACT_APP_BACKEND_URL || "") + "/getdata", {
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.name) {
          setUsername(data.firstName || String(data.name).split(" ")[0]);
          dispatch({ type: "USER", payload: data.role || true });
        }
      } catch (err) {
        // Not signed in or API unreachable: the page works without a greeting.
      }
    })();
  }, [dispatch]);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const onSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category) params.set("category", category);
    const qs = params.toString();
    navigate(qs ? `/FindJobs?${qs}` : "/FindJobs");
  };

  const list = useMemo(() => (Array.isArray(jobs) ? jobs : []), [jobs]);
  const countFor = (name) => list.filter((j) => sameCategory(j.category, name)).length;
  const haveCounts = !isLoading && !isError;
  const [windows, setWindows] = useState(0);
  // What the visitor is doing, for the town to answer: the category chip they point at, whether
  // the search box has focus, and whether they point at Search.
  const [hoverCat, setHoverCat] = useState("");
  const [searchFocus, setSearchFocus] = useState(false);
  const [waveAt, setWaveAt] = useState(false);
  const needle = query.trim().toLowerCase();
  const previewCat = hoverCat || category;
  // Same matching as Find Jobs: title, description and category contain the words.
  const preview = useMemo(() => {
    if (!needle && !previewCat) return null;
    return list.filter(
      (j) => (!needle || `${j.title} ${j.description} ${j.category}`.toLowerCase().includes(needle)) && (!previewCat || sameCategory(j.category, previewCat))
    ).length;
  }, [list, needle, previewCat]);
  const mood = useMemo(() => ({ wave: waveAt, buzz: searchFocus, typed: query.length }), [waveAt, searchFocus, query.length]);
  const catLabel = (name) => CHIP_LABEL[name] || shortCategory(name);
  const [theme] = useTheme();
  const day = theme === "light";

  return (
    <>
      <Helmet>
        <meta charSet="utf-8" />
        <title>WorkHive – Start your freelance adventure</title>
        <meta
          name="description"
          content="Find freelance jobs that fit your skills, or post the work you need done and let the right person find you."
        />
      </Helmet>

      <Navbar change="About us" link="/about" />

      <Page>
        <section className="hero" aria-labelledby="hero-title">
          <PixelArt piece="home" fill className="scene" lit={haveCounts ? (preview == null ? list.length : preview) : null} mood={mood} onInfo={(i) => setWindows(i.windows)} />
          <div className="hero-copy">
            {username && <p className="hello">Welcome back, <span className="who">{username}</span>!</p>}
            <h1 id="hero-title">
              Start your freelance <span className="lit">adventure</span>
            </h1>
            <p className="lede">
              Find paid work that fits your skills, or post a job and let the right freelancer find you.
            </p>

            <form className="search" onSubmit={onSearch} role="search">
              <FiSearch aria-hidden className="search-icon" />
              <label htmlFor="home-search" className="sr-only">
                Search jobs
              </label>
              <input
                id="home-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearchFocus(true)}
                onBlur={() => setSearchFocus(false)}
                placeholder="Try “logo”, “React” or “translation”"
                autoComplete="off"
              />
              <label htmlFor="home-category" className="sr-only">
                Category
              </label>
              <span className="select">
                <select id="home-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {CATEGORIES.map(({ name }) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <FiChevronDown aria-hidden />
              </span>
              <button
                type="submit"
                className="go"
                onMouseEnter={() => setWaveAt(true)}
                onMouseLeave={() => setWaveAt(false)}
                onFocus={() => setWaveAt(true)}
                onBlur={() => setWaveAt(false)}
              >
                Search
              </button>
            </form>

            <nav className="chips" aria-label="Browse jobs by category">
              {CATEGORIES.map(({ name, Icon }) => (
                <Link
                  key={name}
                  to={`/FindJobs?category=${encodeURIComponent(name)}`}
                  className="chip"
                  onMouseEnter={() => setHoverCat(name)}
                  onMouseLeave={() => setHoverCat("")}
                  onFocus={() => setHoverCat(name)}
                  onBlur={() => setHoverCat("")}
                >
                  <Icon aria-hidden className="ic" />
                  {catLabel(name)}
                  {haveCounts && <span className="n">{countFor(name)}</span>}
                </Link>
              ))}
            </nav>
          </div>

          {haveCounts && (
            <p className="town-note" role="status">
              <span className="win" aria-hidden="true" />
              <span>
              {list.length === 0 ? (
                <>
                  {day ? "No open jobs yet, so every window in town is empty." : "No open jobs yet, so the town is dark."} <Link to="/FindJobs/PostJobs">Post the first job</Link> and light a window.
                </>
              ) : preview != null ? (
                <>
                  {preview === 0 ? "No" : preview} {previewCat ? `${catLabel(previewCat)} ` : ""}
                  {preview === 1 ? "job" : "jobs"}
                  {needle ? ` match “${query.trim()}”` : " open"} {day ? "today" : "tonight"}.{" "}
                  {preview === 0 ? (day ? "Every window stays empty." : "The town goes dark.") : windows && preview > windows ? `The town only has ${windows} windows to light.` : day ? "Every yellow window is one." : "Every lit window is one."}
                </>
              ) : (
                <>
                  {list.length} open {list.length === 1 ? "job" : "jobs"} on the board {day ? "today" : "tonight"}.{" "}
                  {windows && list.length > windows ? `The town only has ${windows} windows to light.` : day ? "Every yellow window in town is one." : "Every lit window in town is one."}
                </>
              )}
              </span>
            </p>
          )}
        </section>

        <JobRail jobs={list} isLoading={isLoading} isError={isError} onRetry={getJobs} />

        <FlapBoardSection jobs={list} isLoading={isLoading} isError={isError} onRetry={getJobs} />

        <section className="ways" aria-labelledby="ways-title">
          <h2 id="ways-title" className="ways-title">
            Choose your path
          </h2>
          <Reveal as="article" className="way">
            <PixelArt piece="hired" className="way-art" />
            <div className="way-body">
              <h3>Looking for work?</h3>
              <p>Pick the jobs that fit your skills and your hours, from quick one-week tasks to projects that run for months.</p>
              <ol className="steps">
                <li>Search or browse jobs by category and duration.</li>
                <li>Open a job to read the details and budget.</li>
                <li>Send a proposal to the person who posted it.</li>
              </ol>
              <div className="actions">
                <Link to="/FindJobs" className="pill lantern">
                  Browse jobs
                </Link>
                <Link to="/FindFreelancer/GetHired" className="pill line">
                  Get hired
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal as="article" className="way" delay={0.08}>
            <PixelArt piece="post" className="way-art" />
            <div className="way-body">
              <h3>Need something done?</h3>
              <p>Post the job once and let freelancers who can do it come to you, whatever its size or budget.</p>
              <ol className="steps">
                <li>Describe the work, the timeline and your budget.</li>
                <li>Freelancers find it on the job board.</li>
                <li>Pick the right person and get it done.</li>
              </ol>
              <div className="actions">
                <Link to="/FindJobs/PostJobs" className="pill lantern">
                  Post a job
                </Link>
                <Link to="/FindFreelancer" className="pill line">
                  Find freelancers
                </Link>
              </div>
            </div>
          </Reveal>
        </section>

      </Page>

      <GoToTop />
      <Footer />
    </>
  );
};

const App = () => {
  // index.html shows a spinner until the first page mounts.
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const preloader = document.getElementById("preloader");
    const t = setTimeout(() => {
      if (preloader) preloader.style.display = "none";
      setLoading(false);
    }, preloader && preloader.style.display !== "none" ? 300 : 0);
    return () => clearTimeout(t);
  }, []);

  if (loading) return null;
  return (
    <FilterJobs>
      <Home />
    </FilterJobs>
  );
};

const Page = styled.main`
  /* every page arrives with a short rise (the navbar stays put) */
  animation: fl-page-in 320ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  font-family: var(--fl-font);
  color: var(--fl-ink);
  background: var(--fl-ground);
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;

  h1,
  h2,
  h3 {
    color: var(--fl-ink);
    margin: 0;
  }
  p {
    margin: 0;
  }
  a:hover {
    text-decoration: none;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  /* The town at night fills the first screen; the words sit in its sky. */
  .hero {
    position: relative;
    isolation: isolate;
    min-height: max(660px, calc(100svh - 72px));
    padding: clamp(40px, 7vh, 84px) 40px clamp(230px, 30vh, 320px);
    text-align: center;
    background: var(--fl-hero-bg);
  }
  .scene {
    position: absolute;
    inset: 0;
    z-index: -1;
    height: 100%;
  }
  .hero-copy {
    position: relative;
    max-width: 980px;
    margin: 0 auto;
  }
  /* the greeting hangs over the title like a small sign, so a returning visitor sees it first */
  .hello {
    display: inline-block;
    max-width: 100%;
    margin-bottom: 20px;
    padding: 10px 18px;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-veil-2);
    font: 600 clamp(1.25rem, 2.2vw, 1.6rem) / 1.15 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-ink);
    overflow-wrap: anywhere;
  }
  .hello .who {
    color: var(--fl-clay-ink);
    font-weight: 700;
  }
  .hero h1 {
    font: 700 clamp(2.9rem, 7vw, 5.75rem) / 0.98 var(--fl-display);
    letter-spacing: 0;
    text-wrap: balance;
    text-shadow: 0 2px 18px var(--fl-title-glow);
  }
  .hero h1 .lit {
    color: var(--fl-hero-lit);
  }
  /* by day the lantern word gets a navy pixel outline so it reads against the bright sky */
  :root[data-theme="light"] & .lede {
    color: var(--fl-ink);
    font-weight: 500;
  }
  :root[data-theme="light"] & .hero h1 .lit {
    -webkit-text-stroke: 0.12em var(--fl-ink);
    paint-order: stroke fill;
  }
  .lede {
    max-width: 560px;
    margin: 22px auto 30px;
    font-size: 1.2rem;
    line-height: 1.5;
    color: var(--fl-ink-2);
    text-shadow: 0 1px 12px var(--fl-title-glow);
  }

  .search {
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: 680px;
    margin: 0 auto;
    padding: 6px 6px 6px 18px;
    background: var(--fl-surface);
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius);
    box-shadow: 0 24px 48px -20px rgba(0, 0, 0, 0.8);
    transition: border-color 200ms ease;
  }
  .search:focus-within {
    border-color: var(--fl-clay);
  }
  .search-icon {
    flex-shrink: 0;
    color: var(--fl-ink-3);
    font-size: 1.1rem;
  }
  .search input {
    flex: 1;
    min-width: 0;
    height: 44px;
    border: 0;
    outline: 0;
    background: none;
    font: 500 1.05rem/1 var(--fl-font);
    color: var(--fl-ink);
    caret-color: var(--fl-clay);
  }
  .search input::placeholder {
    color: var(--fl-ink-3);
  }
  .search input::-webkit-search-cancel-button {
    filter: invert(1);
  }
  .select {
    position: relative;
    display: inline-flex;
    align-items: center;
    border-left: 2px solid var(--fl-line);
  }
  .select select {
    appearance: none;
    height: 34px;
    max-width: 190px;
    padding: 0 34px 0 14px;
    border: 0;
    background: none;
    font: 500 1rem/1 var(--fl-font); /* 16px: iPhones zoom into smaller fields */
    color: var(--fl-ink-2);
    cursor: var(--fl-cursor-pointer);
  }
  .select select option {
    background: var(--fl-surface);
    color: var(--fl-ink);
  }
  .select select:focus {
    outline: none;
  }
  .select svg {
    position: absolute;
    right: 12px;
    pointer-events: none;
    color: var(--fl-ink-2);
  }

  /* The game button: a lantern block standing on a darker step. */
  .go,
  .pill.lantern {
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
    box-shadow: var(--fl-bevel);
    font-family: var(--fl-display);
    font-weight: 600;
    letter-spacing: 0.01em;
    transition: background-color 140ms var(--fl-ease), transform 90ms steps(2), box-shadow 90ms steps(2);
  }
  .go:hover,
  .pill.lantern:hover {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
  }
  .go:active,
  .pill.lantern:active {
    transform: translateY(4px);
    box-shadow: 0 0 0 var(--fl-clay-edge);
  }
  .go {
    height: 44px;
    margin-bottom: 4px;
    padding: 0 24px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    font-size: 1.05rem;
    cursor: var(--fl-cursor-pointer);
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    max-width: 980px;
    margin: 22px auto 0;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 36px;
    @media (pointer: coarse) {
      height: 44px;
    }
    padding: 0 13px 0 11px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-veil-2);
    border: 2px solid var(--fl-line-strong);
    font-size: 0.88rem;
    font-weight: 600;
    white-space: nowrap;
    color: var(--fl-ink);
    text-decoration: none;
    transition: color 160ms var(--fl-ease), border-color 160ms var(--fl-ease), background-color 160ms var(--fl-ease), transform 90ms steps(2);
  }
  .chip:hover {
    color: var(--fl-ink);
    border-color: var(--fl-clay);
    background: var(--fl-hover);
    transform: translateY(-2px);
  }
  .chip:active {
    transform: translateY(1px);
  }
  .chip .ic {
    font-size: 0.95rem;
    color: var(--fl-clay-ink);
  }
  .chip .n {
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
  }

  /* What the lit windows mean, set on the meadow under the town. */
  .town-note {
    position: absolute;
    right: 24px;
    bottom: 20px;
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: min(420px, calc(100% - 48px));
    padding: 10px 14px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-veil);
    border: 2px solid var(--fl-line);
    font-size: 0.92rem;
    line-height: 1.4;
    text-align: left;
    color: var(--fl-ink-2);
  }
  .town-note a {
    color: var(--fl-clay-ink);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .town-note .win {
    flex-shrink: 0;
    width: 12px;
    height: 12px;
    background: var(--fl-clay);
    box-shadow: 0 0 0 2px #5d4a64;
  }

  /* Two paths: freelancer and client, each with its own scene. */
  .ways {
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 112px 40px 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
  }
  .ways-title {
    grid-column: 1 / -1;
    margin-bottom: 12px;
    text-align: center;
    font: 700 clamp(2.2rem, 4.4vw, 3.4rem) / 1 var(--fl-display);
  }
  .way {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: var(--fl-radius);
    background: var(--fl-surface);
    border: 2px solid var(--fl-line);
  }
  .way-art {
    border-radius: 0;
    border-bottom: 2px solid var(--fl-line);
    aspect-ratio: 2 / 1;
  }
  .way-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 32px 36px 36px;
  }
  .way h3 {
    font: 700 clamp(1.7rem, 2.8vw, 2.2rem) / 1.05 var(--fl-display);
  }
  .way-body > p {
    margin-top: 12px;
    max-width: 46ch;
    font-size: 1.06rem;
    line-height: 1.55;
    color: var(--fl-ink-2);
  }
  .steps {
    counter-reset: step;
    list-style: none;
    margin: 24px 0 0;
    padding: 0;
    display: grid;
    gap: 12px;
  }
  .steps li {
    counter-increment: step;
    display: flex;
    align-items: baseline;
    gap: 12px;
    font-size: 1.02rem;
    line-height: 1.45;
    color: var(--fl-ink);
  }
  .steps li::before {
    content: counter(step);
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    background: var(--fl-sand-2);
    color: var(--fl-clay-ink);
    font: 700 0.9rem/1 var(--fl-display);
    font-variant-numeric: tabular-nums;
    transform: translateY(-1px);
  }
  .actions {
    margin-top: auto;
    padding-top: 32px;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    height: 46px;
    margin-bottom: 4px;
    padding: 0 22px;
    border-radius: var(--fl-radius-sm);
    font-weight: 600;
    text-decoration: none;
  }
  .pill.line {
    box-shadow: inset 0 0 0 2px var(--fl-line-strong);
    color: var(--fl-ink);
    transition: background-color 160ms var(--fl-ease), box-shadow 160ms var(--fl-ease);
  }
  .pill.line:hover {
    background: var(--fl-hover);
    box-shadow: inset 0 0 0 2px var(--fl-ink-3);
    color: var(--fl-ink);
  }

  @media (max-width: 900px) {
    .ways {
      grid-template-columns: 1fr;
      padding-top: 88px;
    }
  }
  @media (max-width: 640px) {
    .hero {
      min-height: 0;
      padding: 32px 20px 250px;
    }
    .lede {
      font-size: 1.08rem;
    }
    .search {
      flex-wrap: wrap;
      padding: 8px 8px 10px 14px;
    }
    .search input {
      flex-basis: calc(100% - 40px);
    }
    .select {
      /* Its own row: sharing one with Search cut "All categories" short. */
      flex: 1 1 100%;
      border-left: 0;
      border-top: 2px solid var(--fl-line);
      padding-top: 6px;
    }
    .select select {
      max-width: none;
      width: 100%;
      padding-left: 0;
    }
    .go {
      flex: 1 1 100%;
      margin-top: 6px;
    }
    .chips {
      flex-wrap: nowrap;
      justify-content: flex-start;
      overflow-x: auto;
      margin: 18px -20px 0;
      padding: 0 20px 6px;
      scrollbar-width: none;
    }
    .chips::-webkit-scrollbar {
      display: none;
    }
    .chip {
      flex-shrink: 0;
    }
    .town-note {
      left: 12px;
      right: 12px;
      bottom: 12px;
      max-width: none;
      font-size: 0.86rem;
    }
    .ways {
      padding: 72px 12px 0;
      gap: 12px;
    }
    .way-body {
      padding: 24px 22px 28px;
    }
  }
`;

export default App;
