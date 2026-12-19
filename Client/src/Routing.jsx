import React, { createContext, useEffect, useReducer } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { initialState, reducer } from "./reducer/UseReducer";
import App from "./App";
import Login from "./Login";
import FindJobs from "./FindJobs";
import Logout from "./Components/Logout";
import Error from "./Components/Error";
import PostJobs from "./Components/PostJobs";
import SingleJob from "./Components/SingleJob";
import Profile from "./Components/Profile";
import GetHired from "./Components/GetHired";
import FindFreelancer from "./FindFreelancer";
import Dashboard from "./Components/Dashboard";
import PublicProfile from "./Components/PublicProfile";
import Messages from "./Components/Messages";
import AdminPage from "./Components/AdminPage";
import AboutPage from "./Components/legal/AboutPage";
import PricingPage from "./Components/legal/PricingPage";
import ContactPage from "./Components/legal/ContactPage";
import TermsPage from "./Components/legal/TermsPage";
import PrivacyPage from "./Components/legal/PrivacyPage";
import RefundsPage from "./Components/legal/RefundsPage";
import MotionRoot from "./motion/MotionRoot";
import Assistant from "./Components/Assistant";

// const App = lazy(() => import("./App"));
// const Login = lazy(() => import("./Login"));
// const Error = lazy(() => import("./Components/Error"));
// const PostJobs = lazy(() => import("./Components/PostJobs"));
// const SingleJob = lazy(() => import("./Components/SingleJob"));
// const Profile = lazy(() => import("./Components/Profile"));
// const GetHired = lazy(() => import("./Components/GetHired"));

// Context API
export const UserContext = createContext();

const Paths = () => {
  return (
    // <Suspense fallback={<h1> </h1>}>
    <Routes>
      <Route exact path="/" element={<App />}></Route>
      <Route exact path="/Logout" element={<Logout />}></Route>
      <Route path="/Home" element={<App />}></Route>
      <Route exact path="/Login1" element={<Login />}></Route>
      <Route path="/Home/Login1" element={<Login />}></Route>
      <Route path="/Home/Logout" element={<Logout />}></Route>
      <Route path="Login" element={<Login />}></Route>
      <Route path="/Dashboard" element={<Dashboard />}></Route>
      <Route path="/profile" element={<Profile />}></Route>
      <Route path="/people/:id" element={<PublicProfile />}></Route>
      <Route path="/messages" element={<Messages />}></Route>
      <Route path="/messages/:id" element={<Messages />}></Route>
      <Route path="/admin" element={<AdminPage />}></Route>
      <Route path="/about" element={<AboutPage />}></Route>
      <Route path="/pricing" element={<PricingPage />}></Route>
      <Route path="/contact" element={<ContactPage />}></Route>
      <Route path="/terms" element={<TermsPage />}></Route>
      <Route path="/privacy" element={<PrivacyPage />}></Route>
      <Route path="/refunds" element={<RefundsPage />}></Route>
      <Route path="/FindJobs" element={<FindJobs />}></Route>
      <Route path="/FindJobs/:id" element={<SingleJob />}></Route>
      <Route path="/FindJobs/Profile" element={<Profile />}></Route>
      <Route path="/FindJobs/Profile/Home" element={<App />}></Route>
      <Route path="/FindJobs/Logout" element={<Logout />}></Route>
      <Route path="/FindJobs/Home" element={<App />}></Route>
      <Route path="/FindJobs/PostJobs" element={<PostJobs />}></Route>
      <Route path="/FindFreelancer" element={<FindFreelancer />}></Route>
      <Route path="/FindFreelancer/Login" element={<Login />}></Route>
      <Route path="/FindFreelancer/Home" element={<App />}></Route>
      <Route path="/FindFreelancer/GetHired" element={<GetHired />}></Route>
      <Route path="/FindFreelancer/Profile" element={<Profile />}></Route>
      <Route path="/FindFreelancer/Profile/Home" element={<App />}></Route>
      <Route path="/FindFreelancer/Logout" element={<Logout />}></Route>

      <Route path="/Logout" element={<Logout />}></Route>
      <Route path="*" element={<Error />}></Route>
    </Routes>
    // </Suspense>
  );
};

const Routing = () => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Ask the server once, on load, whether this visitor is signed in, so the navbar is right on
  // every page (not only the pages that fetch the user for themselves).
  useEffect(() => {
    let live = true;
    fetch((process.env.REACT_APP_BACKEND_URL || "") + "/getdata", { headers: { Accept: "application/json" }, credentials: "include" })
      .then(async (res) => {
        if (!live) return;
        if (!res.ok) return dispatch({ type: "USER", payload: false });
        const me = await res.json().catch(() => ({}));
        if (live) dispatch({ type: "USER", payload: me.role || true });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      <UserContext.Provider value={{ state, dispatch }}>
        <MotionRoot>
          <BrowserRouter>
            <Paths />
            <Assistant />
          </BrowserRouter>
        </MotionRoot>
      </UserContext.Provider>
    </>
  );
};

export default Routing;
