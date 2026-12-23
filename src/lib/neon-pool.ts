import { neonConfig, Pool } from "@neondatabase/serverless";
import WebSocket from "ws";

// Pin the transport for interactive transactions on Node and Vercel.
neonConfig.webSocketConstructor = WebSocket;
export { Pool };
