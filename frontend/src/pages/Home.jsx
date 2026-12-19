import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "../../utils/firebase";
import api from "../../utils/axios";
import { useUserStore } from "../stores/userStore";


function Home() {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const setUserData = useUserStore((state) => state.setUserData);

  const handleLogin = async (token) => {
    try {
      const { data } = await api.post("/auth/login", { token });
      setUserData(data)
    } catch (error) {
      console.log(error);
      setErrorMessage("We couldn't complete your sign-in. Please try again.");
    }
  };

  const googleLogin = async () => {
    setIsSigningIn(true);
    setErrorMessage("");
    try {
      const data = await signInWithPopup(auth, googleProvider);
      const token = await data.user.getIdToken();
      await handleLogin(token);
    } catch (error) {
      console.error("Google sign-in failed:", error);
      setErrorMessage("Google sign-in didn't work. Please try again.");
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <main
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0b0b0b] px-5 py-12 text-white"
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

      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="relative w-full max-w-[440px]"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, duration: 0.3 }}
          className="rounded-[24px] border border-white/10 bg-white/[0.055] p-7 shadow-[0_24px_100px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:p-10"
        >
          <div className="mb-9 flex justify-center items-center gap-3">
            <span className="text-sm font-medium tracking-[0.22em] text-white/70">
              Multi Agent Platform
            </span>
          </div>

          <div className="mb-8">
            <p className="mb-3 flex justify-center text-xs font-semibold uppercase tracking-[0.22em] text-gray-400">
              Your space, in focus
            </p>
            <h1 className="text-3xl flex justify-center font-semibold tracking-tight text-white sm:text-[2.1rem]">
              Welcome back
            </h1>
            <p className="mt-3 flex justify-center max-w-sm text-sm leading-6 text-gray-300">
              Sign in to pick up right where you left off.
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={isSigningIn ? undefined : { y: -2 }}
            whileTap={isSigningIn ? undefined : { scale: 0.99 }}
            className="group flex min-h-14 w-full items-center justify-center gap-3 rounded-xl border border-white/20 bg-white px-5 py-3.5 text-sm font-semibold text-gray-900 shadow-[0_8px_24px_rgba(0,0,0,0.18)] transition-colors duration-200 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70"
            onClick={googleLogin}
            disabled={isSigningIn}
          >
            <AnimatePresence mode="wait" initial={false}>
              {isSigningIn ? (
                <motion.span
                  key="signing-in"
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.12 }}
                  className="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-gray-700"
                />
              ) : (
                <motion.svg
                  key="google-icon"
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.12 }}
                  viewBox="0 0 48 48"
                  className="h-5 w-5"
                >
                <path
                  fill="#4285F4"
                  d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
                />
                <path
                  fill="#34A853"
                  d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"
                />
                <path
                  fill="#FBBC05"
                  d="M12.6 27.7a12 12 0 0 1 0-7.5v-5.3H5.8a20 20 0 0 0 0 18.1l6.8-5.3Z"
                />
                <path
                  fill="#EA4335"
                  d="M24 11.8c3 0 5.7 1 7.8 3.1l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 14.9l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z"
                />
                </motion.svg>
              )}
            </AnimatePresence>
            <span>
              {isSigningIn ? "Connecting to Google..." : "Continue with Google"}
            </span>
          </motion.button>

          <div aria-live="polite" className="min-h-7 pt-3">
            <AnimatePresence initial={false}>
              {errorMessage && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="text-center text-sm text-gray-200"
                >
                  {errorMessage}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="my-6 flex items-center gap-4">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-gray-500">
              Secure access
            </span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <p className="text-center text-xs leading-5 text-gray-400">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </motion.div>

        <p className="mt-6 text-center text-xs text-gray-500">
          Protected with Google authentication
        </p>
      </motion.section>
    </main>
  );
}

export default Home;
