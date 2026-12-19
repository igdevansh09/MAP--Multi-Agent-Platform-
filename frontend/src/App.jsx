import { useEffect, useState } from "react"
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { getCurrentUser } from "./features/getCurrentUser";
import { useUserStore } from "./stores/userStore";
import Sidebar from "./components/Sidebar";
import ChatArea from "./components/ChatArea";
import Artifact from "./components/Artifact";
import Home from "./pages/Home";

function App() {
  const setUserData = useUserStore((state) => state.setUserData);
  const userData = useUserStore((state) => state.userData);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const checkAuthentication = async () => {
      const data = await getCurrentUser();
      if (isMounted) {
        setUserData(data);
        setIsCheckingAuth(false);
      }
    };

    checkAuthentication();
    return () => {
      isMounted = false;
    };
  }, [setUserData]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        {isCheckingAuth ? (
          <motion.div
            key="checking-auth"
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex h-screen items-center justify-center bg-[#0b0b0b] text-sm text-[#b4b4b4]"
            style={{
              backgroundImage:
                "radial-gradient(ellipse at 18% 18%, rgba(160, 160, 160, 0.12), transparent 38%), radial-gradient(ellipse at 82% 78%, rgba(100, 100, 100, 0.12), transparent 36%)",
            }}
          >
            Checking your session...
          </motion.div>
        ) : !userData ? (
          <motion.div
            key="login"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <Home />
          </motion.div>
        ) : (
          <motion.div
            key="workspace"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="relative h-screen overflow-hidden bg-[#0b0b0b] text-white"
            style={{
              backgroundImage:
                "radial-gradient(ellipse at 18% 18%, rgba(160, 160, 160, 0.12), transparent 38%), radial-gradient(ellipse at 82% 78%, rgba(100, 100, 100, 0.12), transparent 36%)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-white/5 blur-[100px]" />
              <div className="absolute -right-20 bottom-1/4 h-80 w-80 rounded-full bg-white/5 blur-[110px]" />
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
            </div>
            <div className="relative z-10 flex h-full min-w-0">
              <Sidebar />
              <ChatArea />
              <Artifact />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

export default App
