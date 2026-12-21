import axios from 'axios';
import { getCurrentSessionEpoch, shouldDispatchSessionExpired } from './sessionEpoch.js';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || '/api';
const apiBaseUrl = configuredBaseUrl.replace(/\/+$/, '').replace(/\/api$/i, '') + '/api';

const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true
});

apiClient.interceptors.request.use((config) => {
  config._authSessionEpoch = getCurrentSessionEpoch();
  return config;
});

export const SESSION_EXPIRED_EVENT = 'civicpulse:session-expired';

apiClient.interceptors.response.use(undefined, (error) => {
  const requestUrl = error.config?.url ?? '';
  const isPublicCredentialRequest = /^\/?auth\/(login|register)\/?$/.test(requestUrl);
  if (
    shouldDispatchSessionExpired(error.config?._authSessionEpoch, error.response?.status) &&
    !isPublicCredentialRequest &&
    typeof window !== 'undefined'
  ) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return Promise.reject(error);
});

/**
 * Extracts the response body from an Axios request.
 *
 * @param {Promise<{ data: Object }>} request - Axios request promise.
 * @returns {Promise<Object>} API response body.
 */
export function body(request) {
  return request.then(({ data }) => data);
}

/**
 * Sends a GET request and returns the response body.
 *
 * @param {string} path - API path.
 * @param {Object} params - Query parameters.
 * @returns {Promise<Object>} API response body.
 */
export function get(path, params) {
  return body(apiClient.get(path, { params }));
}

/**
 * Sends a POST request and returns the response body.
 *
 * @param {string} path - API path.
 * @param {Object} payload - Request payload.
 * @param {Object} config - Optional Axios request configuration.
 * @returns {Promise<Object>} API response body.
 */
export function post(path, payload, config) {
  return body(apiClient.post(path, payload, config));
}

/**
 * Sends a PUT request and returns the response body.
 *
 * @param {string} path - API path.
 * @param {Object} payload - Request payload.
 * @returns {Promise<Object>} API response body.
 */
export function put(path, payload) {
  return body(apiClient.put(path, payload));
}

/**
 * Sends a PATCH request and returns the response body.
 *
 * @param {string} path - API path.
 * @param {Object} payload - Request payload.
 * @returns {Promise<Object>} API response body.
 */
export function patch(path, payload) {
  return body(apiClient.patch(path, payload));
}

/**
 * Sends a DELETE request and returns the response body.
 *
 * @param {string} path - API path.
 * @param {Object} config - Optional Axios request configuration.
 * @returns {Promise<Object>} API response body.
 */
export function remove(path, config) {
  return body(apiClient.delete(path, config));
}

export default apiClient;
