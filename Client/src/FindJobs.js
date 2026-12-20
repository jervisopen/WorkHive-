import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import Navbar from "./Components/Navbar";
import JobBoard from "./Components/JobBoard";
import GoToTop from "./Components/GoToTop";
import Footer from "./Components/Footer";
import { FilterJobs } from "./context/jobcontext";

const FindJobs = () => {
  // index.html shows a spinner until the first page mounts.
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const preloader = document.getElementById("preloader");
    if (preloader) preloader.style.display = "none";
    setLoading(false);
  }, []);

  // The board is open to everyone, as on the home page; sending a proposal asks guests to log in.
  // Who is signed in (and on which side) is worked out once, in Routing.

  if (loading) return null;

  return (
    <FilterJobs>
      <Helmet>
        <meta charSet="utf-8" />
        <title>Find Jobs – WorkHive</title>
        <meta name="description" content="Search and filter freelance jobs on WorkHive." />
      </Helmet>
      <Navbar />
      <JobBoard />
      <GoToTop />
      <Footer />
    </FilterJobs>
  );
};

export default FindJobs;
