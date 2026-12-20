import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { accountService } from "../services/account.service";

const accounts = accountService();

// Tell Passport to use Google OAuth 2.0 as the authentication strategy
passport.use(new GoogleStrategy({
    // clientID + clientSecret prove to Google that this request comes from our registered app
    clientID: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    // Google will redirect the user back to this URL after login
    callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:8000/auth/google/callback",
}, async (accessToken, refreshToken, profile, done) => {
    // This verify callback runs after Google confirms the user's identity
    // profile contains the user's Google info (email, name, photo)
    // done(null, profile) tells Passport "success, here is the user"
    // done(error, false) tells Passport "something went wrong, login failed"
    try {
        const email = profile.emails?.[0]?.value;
        if (!email) {
            return done(new Error("Google account did not return an email"), false);
        }

        const user = await accounts.googleAccount(profile.id, email);
        done(null, user);
    } catch (error) {
        done(error as Error, false);
    }
}));

export default passport;
