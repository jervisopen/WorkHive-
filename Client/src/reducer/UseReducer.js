// Who is signed in: null (not checked yet), false (signed out), "client" or "freelancer" (the side
// of the account), or true (signed in, side not known: an account from before the split).
export const initialState = null;

export const reducer = (state, action) => {
    if (action.type === "USER") {
        // Pages that only learn "signed in" must not wipe a side that is already known.
        if (action.payload === true && (state === "client" || state === "freelancer")) return state;
        return action.payload;
    }

    return state;
}
