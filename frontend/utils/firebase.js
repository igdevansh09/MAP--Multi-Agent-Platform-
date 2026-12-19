// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "multi-agent-platform-8b405.firebaseapp.com",
  projectId: "multi-agent-platform-8b405",
  storageBucket: "multi-agent-platform-8b405.firebasestorage.app",
  messagingSenderId: "863940933587",
  appId: "1:863940933587:web:3c77fb7a0277e6bf3aa126",
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth()
export const googleProvider = new GoogleAuthProvider()