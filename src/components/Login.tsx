import { FaGoogle } from "react-icons/fa";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase";

const Login = () => {
  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Error signing in:", error);
    }
  };

  return (
    <div id="login-page">
      <div id="login-card">
        <h2>Welcome to UniChat Modern!</h2>

        <button className="login-button google" onClick={handleLogin}>
          <FaGoogle /> Sign In With Google
        </button>
      </div>
    </div>
  );
};

export default Login;
