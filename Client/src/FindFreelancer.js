import React from "react";
import { Helmet } from "react-helmet";
import Navbar from "./Components/Navbar";
import FindFreelan from "./Components/FFlancer";
import GoToTop from "./Components/GoToTop";
import Footer from "./Components/Footer";
import { Surface, useHidePreloader } from "./Components/Shell";

// Open to everyone: a client can look around before signing up.
const FindFreelancer = () => {
  useHidePreloader();
  return (
    <>
      <Helmet>
        <meta charSet="utf-8" />
        <title>Find freelancers – WorkHive</title>
        <meta name="description" content="Real freelancers with real profiles: skills, portfolio and record." />
      </Helmet>
      <Navbar />
      <Surface>
        <FindFreelan />
      </Surface>
      <GoToTop />
      <Footer />
    </>
  );
};

export default FindFreelancer;
