// NOT MOUNTED. New projects no longer take any payment through WorkHive, so the site-wide
// "pretend money" strip was taken out of index.js. Test money now only appears on older escrow
// projects, and their cards and the older-projects wallet say so where it matters.
// Kept for reference; delete together with Server/lib/testMoney.js once older projects are closed.
import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { api } from "../Helpers/api";

export default function TestMoneyBanner() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    api("GET", "/public/config").then((r) => live && r.ok && setOn(Boolean(r.data.testMoney)));
    return () => {
      live = false;
    };
  }, []);
  if (!on) return null;
  return (
    <Strip role="note">
      <b>Test mode.</b> Payments use pretend money: nothing is charged and nothing is paid out.
    </Strip>
  );
}

const Strip = styled.p`
  margin: 0;
  padding: 7px max(16px, env(safe-area-inset-right)) 7px max(16px, env(safe-area-inset-left));
  background: repeating-linear-gradient(-45deg, #ffc247 0 14px, #ffd36e 14px 28px);
  color: #2b1a06;
  font: 500 0.88rem/1.35 var(--fl-font, sans-serif);
  text-align: center;
  b {
    font-weight: 700;
  }
`;
