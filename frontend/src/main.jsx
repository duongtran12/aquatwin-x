import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import OperationsApp from "./operations/OperationsApp";
import { Access } from "./operations/Access";

const tools = import.meta.env.VITE_INVITE_PILOT !== "1" && new URLSearchParams(location.search).has("tools");
if (tools) import("./styles.css");
else import("./operations/operations.css");

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Access>
      {tools ? (
        <>
          <a
            href="./"
            style={{
              position: "fixed",
              bottom: 4,
              left: 8,
              zIndex: 20,
              color: "#60dbcf",
              background: "#06151d",
            }}
          >
            ← L-Town
          </a>
          <App />
        </>
      ) : (
        <OperationsApp />
      )}
    </Access>
  </React.StrictMode>,
);
