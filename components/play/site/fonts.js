import { Anton, Inter } from "next/font/google";

// The web pages around the game. Anton for titles, Inter for everything else (both SIL OFL).
const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-ps-display", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-ps-body", display: "swap" });

export const siteFonts = `${display.variable} ${body.variable}`;
