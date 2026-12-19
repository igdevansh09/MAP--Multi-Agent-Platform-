import api from "../../utils/axios.js"

export const getCurrentUser = async () => {
    try {
        const { data } = await api.get("/auth/me")
        return data
    } catch (error) {
        console.log(error);
        return null
    }
}