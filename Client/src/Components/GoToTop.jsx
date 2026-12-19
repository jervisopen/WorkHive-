import React, { useEffect, useState } from "react";
import styled, { ThemeProvider } from "styled-components";
import { FaArrowUp } from "react-icons/fa";

const GoToTop = () => {
  const [isVisible, setIsVisible] = useState(false);

  const goToBtn = () => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  };

  const listenToScroll = () => {
    let heightToHidden = 600;
    const winScroll =
      document.body.scrollTop || document.documentElement.scrollTop;

    if (winScroll > heightToHidden) {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  };

  useEffect(() => {
    window.addEventListener("scroll", listenToScroll);
    return () => window.removeEventListener("scroll", listenToScroll);
  }, []);
  const theme = {
    colors: {
      btn: "var(--fl-brand)",
      shadow: "var(--fl-shadow-lift)",
    },
    media: {
      mobile: "768px", tab: "998px",
    }
  };
  return (
    <ThemeProvider theme={theme}>
      <>
        <Wrapper>
          {isVisible && (
            <button type="button" className="top-btn" onClick={goToBtn} aria-label="Back to top">
              <FaArrowUp className="top-btn--icon" aria-hidden />
            </button>
          )}
        </Wrapper>
      </>
    </ThemeProvider>
  );
};

const Wrapper = styled.section`
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;

  .top-btn {
    font-size: 1.1rem;
    border: 0;
    width: 3rem;
    height: 3rem;
    color: var(--fl-on-lantern);
    background-color: var(--fl-clay);
    box-shadow: var(--fl-bevel);
    border-radius: var(--fl-radius-sm);
    position: fixed;
    bottom: calc(1.5rem + var(--fl-fab-lift, 0px) + env(safe-area-inset-bottom));
    right: calc(2rem + env(safe-area-inset-right));
    z-index: 999;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: var(--fl-cursor-pointer);

    .top-btn--icon {
    height: 20px;
}

    &--icon {

    }

    @keyframes gototop {
      0% {
        transform: translateY(-0.5rem);
      }
      100% {
        transform: translateY(0.5rem);
      }
    }
  }

  @media (max-width: ${({ theme }) => theme.media.mobile}) {
    .top-btn {
      right: 0;
      left: 40%;
    }
  }
`;

export default GoToTop;