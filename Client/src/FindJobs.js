import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet";
import Navbar from "./Components/Navbar";
import JobBoard from "./Components/JobBoard";
import GoToTop from "./Components/GoToTop";
import Footer from "./Components/Footer";
import { FilterJobs } from "./context/jobcontext";
import { UserContext } from "./Routing";

const FindJobs = () => {
  const navigate = useNavigate();
  const { dispatch } = useContext(UserContext);

  // index.html shows a spinner until the first page mounts.
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const preloader = document.getElementById("preloader");
    if (preloader) preloader.style.display = "none";
    setLoading(false);
  }, []);

  // Find Jobs is for signed-in users: the API answers 401 without a session cookie.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch((process.env.REACT_APP_BACKEND_URL || "") + "/Findjobs", {
          method: "GET",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          credentials: "include",
        });
        if (!res.ok) throw new Error(`Not signed in (${res.status})`);
        dispatch({ type: "USER", payload: true });
      } catch (err) {
        navigate("/Login");
      }
    })();
  }, [dispatch, navigate]);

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
