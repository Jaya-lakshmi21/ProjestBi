const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_BACKEND_URL || '/api';

export { BACKEND_URL };
export default BACKEND_URL;
