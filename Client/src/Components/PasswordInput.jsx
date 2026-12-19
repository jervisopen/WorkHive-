// A password box with an eye button that shows or hides what has been typed.
import React, { forwardRef, useState } from "react";
import styled from "styled-components";
import { FiEye, FiEyeOff } from "react-icons/fi";

const PasswordInput = forwardRef(function PasswordInput(props, ref) {
  const [shown, setShown] = useState(false);
  return (
    <Box>
      <input ref={ref} {...props} type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        className="eye"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        aria-controls={props.id}
        title={shown ? "Hide password" : "Show password"}
      >
        {shown ? <FiEyeOff aria-hidden /> : <FiEye aria-hidden />}
      </button>
    </Box>
  );
});
export default PasswordInput;

const Box = styled.div`
  position: relative;
  display: block;
  input {
    width: 100%;
    padding-right: 52px !important;
  }
  .eye {
    position: absolute;
    top: 50%;
    right: 4px;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: transparent;
    color: var(--fl-ink-2);
    font-size: 1.15rem;
    cursor: var(--fl-cursor-pointer, pointer);
  }
  .eye:hover {
    background: var(--fl-hover);
    color: var(--fl-ink);
  }
  .eye:focus-visible {
    outline: 3px solid var(--fl-clay);
    outline-offset: 0;
  }
  @media (pointer: coarse) {
    .eye {
      width: 44px;
      height: 44px;
      right: 2px;
    }
  }
`;
