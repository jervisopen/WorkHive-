import React, { useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import PixelArt from "./PixelArt";
import { UserContext } from "../Routing";
import { useHidePreloader } from "./Shell";

const Logout = () => {
  useHidePreloader();
  const { dispatch } = useContext(UserContext);
  const navigate = useNavigate();

  useEffect(() => {
    fetch((process.env.REACT_APP_BACKEND_URL || "") + "/Logout", {
      method: "GET",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      credentials: "include",
    })
      .catch(() => {
        // Even if the request fails, clear the signed-in state locally.
      })
      .finally(() => {
        dispatch({ type: "USER", payload: false });
        navigate("/Login", { replace: true });
      });
  }, [dispatch, navigate]);

  return (
    <Wrapper role="status">
      <PixelArt piece="logout" className="art" />
      <p>Logging you out… see you next time.</p>
    </Wrapper>
  );
};

const Wrapper = styled.main`
  min-height: 100vh;
    min-height: 100dvh;
  display: flex;
  flex-direction: column;
  gap: 28px;
  align-items: center;
  justify-content: center;
  padding: 24px;

  .art {
    width: min(100%, 480px);
  }
  background: var(--fl-ground);
  font: 800 1.6rem/1 var(--fl-display);
  letter-spacing: -0.03em;
  color: var(--fl-ink);
`;

export default Logout;
