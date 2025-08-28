import axios, { AxiosError } from 'axios'
import { backendBaseUrl } from '@/lib/constants'
import { useSettingsStore } from '@/stores/settings'
import { navigationService } from '@/services/navigation'

export type ModelSettings = {
  model: string
  host: string
  stream: boolean
  // New: audio settings for olfaction
  enable_audio_enrich?: boolean
  target_sr?: number
}

export type MedicalMessage = {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  image_base64?: string | null
  image_filename?: string | null
  // new optional audio filename for playback
  audio_filename?: string | null
}

export type MedicalSession = {
  id: string
  category: 'inspection' | 'olfaction' | 'inquiry' | 'palpation'
  user: string
  created_at: string
  updated_at: string
  messages: MedicalMessage[]
  model: ModelSettings
}

export type SessionSummary = {
  id: string
  category: string
  created_at: string
  updated_at: string
  preview: string
  message_count: number
}

const axiosInstance = axios.create({
  baseURL: backendBaseUrl + '/api/medical',
})

axiosInstance.interceptors.request.use((config) => {
  const apiKey = useSettingsStore.getState().apiKey
  const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
  if (token) config.headers['Authorization'] = `Bearer ${token}`
  if (apiKey) config.headers['X-API-Key'] = apiKey
  return config
})

axiosInstance.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      navigationService.navigateToLogin()
      return Promise.reject(new Error('Authentication required'))
    }
    return Promise.reject(error)
  }
)

export async function getModelSettings(): Promise<ModelSettings> {
  const { data } = await axiosInstance.get('/settings')
  return data
}

export async function updateModelSettings(settings: ModelSettings): Promise<void> {
  await axiosInstance.put('/settings', settings)
}

export async function listSessions(category: string): Promise<SessionSummary[]> {
  const { data } = await axiosInstance.get('/sessions', { params: { category } })
  return data
}

export async function getSession(category: string, sessionId: string): Promise<MedicalSession> {
  const { data } = await axiosInstance.get(`/sessions/${sessionId}`, { params: { category } })
  return data
}

export async function startSession(category: string, prompt: string, imageFile?: File, audioFile?: File, transcript?: string): Promise<{ session_id: string; assistant: string; session: MedicalSession }> {
  const form = new FormData()
  form.append('category', category)
  form.append('prompt', prompt)
  if (imageFile) form.append('image', imageFile)
  if (audioFile) form.append('audio', audioFile)
  if (transcript !== undefined) form.append('transcript', transcript)
  const { data } = await axiosInstance.post('/sessions/start', form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return data
}

export async function analyzeInspection(imageFile: File, prompt: string): Promise<{ session_id: string; assistant: string; session: MedicalSession }> {
  const form = new FormData()
  form.append('image', imageFile)
  form.append('prompt', prompt)
  const { data } = await axiosInstance.post('/inspection/analyze', form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return data
}

export async function continueSession(category: string, sessionId: string, prompt: string, imageFile?: File, audioFile?: File, transcript?: string): Promise<{ assistant: string; session: MedicalSession }> {
  const form = new FormData()
  form.append('category', category)
  form.append('prompt', prompt)
  if (imageFile) form.append('image', imageFile)
  if (audioFile) form.append('audio', audioFile)
  if (transcript !== undefined) form.append('transcript', transcript)
  const { data } = await axiosInstance.post(`/sessions/${sessionId}/message`, form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return data
}

// Fetch protected image as blob and return a temporary object URL
export async function getSessionImageUrl(category: string, sessionId: string, filename: string): Promise<string> {
  const response = await axiosInstance.get(`/sessions/${sessionId}/images/${encodeURIComponent(filename)}`, {
    params: { category },
    responseType: 'blob'
  })
  const blob = response.data as Blob
  return URL.createObjectURL(blob)
}

// Fetch protected audio as blob and return a temporary object URL
export async function getSessionAudioUrl(category: string, sessionId: string, filename: string): Promise<string> {
  const response = await axiosInstance.get(`/sessions/${sessionId}/audio/${encodeURIComponent(filename)}`, {
    params: { category },
    responseType: 'blob'
  })
  const blob = response.data as Blob
  return URL.createObjectURL(blob)
}

export async function deleteSession(category: string, sessionId: string): Promise<{ status: string; deleted: boolean }> {
  const { data } = await axiosInstance.delete(`/sessions/${sessionId}`, { params: { category } })
  return data
}
