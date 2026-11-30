"use client";

import dynamic from "next/dynamic";

/**
 * Client-only entry of the viewer: it reads the viewport and the last screen
 * seen (localStorage, P5) in its first render, so it is not rendered on the
 * server. The pages it shows are still rendered on the server and passed in.
 */
const CronicaViewerClient = dynamic(() => import("./CronicaViewer"), { ssr: false });

export default CronicaViewerClient;
