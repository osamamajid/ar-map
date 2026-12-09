import { Route, Routes } from "react-router-dom";
import SharePage from "./pages/SharePage";
import ViewSharePage from "./pages/ViewSharePage";
import { useDeepLinks } from "./lib/useDeepLinks";

export default function App() {
  useDeepLinks();
  return (
    <Routes>
      <Route path="/" element={<SharePage />} />
      <Route path="/s/:id" element={<ViewSharePage />} />
      <Route path="*" element={<SharePage />} />
    </Routes>
  );
}
