import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDfEoIn2z5hroGO5lsQC-KtT8Fn1fw_2dk",
  authDomain: "social-media-task-tracker.firebaseapp.com",
  projectId: "social-media-task-tracker",
  storageBucket: "social-media-task-tracker.firebasestorage.app",
  messagingSenderId: "172873041186",
  appId: "1:172873041186:web:92a161b00606532deed17b",
  measurementId: "G-4TQCKTS79D",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
