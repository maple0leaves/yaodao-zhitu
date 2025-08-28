import axios from 'axios'
import { backendBaseUrl } from '@/lib/constants'

// Simple hello API for SmartDiagnosis
export const diagnosisHello = async (): Promise<string> => {
	const res = await axios.get(`${backendBaseUrl}/diagnosis/hello`, {
		responseType: 'text'
	})
	return res.data as string
}

export interface InitCheckResponse {
	username: string
	path: string
	created_or_empty: boolean
	session_timestamp: string
	session_path: string
	session_subdirs?: {
		images: string
		audio: string
		pulse: string
	}
}

export const diagnosisInitCheck = async (): Promise<InitCheckResponse> => {
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = {}
	if (token) headers['Authorization'] = `Bearer ${token}`
	const res = await axios.post(`${backendBaseUrl}/diagnosis/init_check`, undefined, { headers })
	return res.data as InitCheckResponse
}

export interface DiagnosisSessionItem { id: string; timestamp: number }
export interface DiagnosisSessionsResponse { username: string; sessions: DiagnosisSessionItem[] }

export const fetchDiagnosisSessions = async (): Promise<DiagnosisSessionsResponse> => {
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = {}
	if (token) headers['Authorization'] = `Bearer ${token}`
	const res = await axios.get(`${backendBaseUrl}/diagnosis/sessions`, { headers })
	return res.data as DiagnosisSessionsResponse
}

// Image analysis now returned with upload endpoint

export interface UploadImageResponse {
	username: string
	session_timestamp: string
	filename: string
	path: string
	relative_path: string
	analysis?: string
}

export const uploadDiagnosisImage = async (sessionTimestamp: string, blob: Blob, fileName?: string): Promise<UploadImageResponse> => {
	const form = new FormData()
	form.append('session_timestamp', sessionTimestamp)
	form.append('file', blob, fileName || 'capture.jpg')
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = {}
	if (token) headers['Authorization'] = `Bearer ${token}`
	const res = await axios.post(`${backendBaseUrl}/diagnosis/upload/image`, form, { headers })
	return res.data as UploadImageResponse
}

export const uploadDiagnosisAudio = async (sessionTimestamp: string, blob: Blob, fileName?: string): Promise<UploadImageResponse> => {
	const form = new FormData()
	form.append('session_timestamp', sessionTimestamp)
	form.append('file', blob, fileName || 'record.webm')
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = {}
	if (token) headers['Authorization'] = `Bearer ${token}`
	const res = await axios.post(`${backendBaseUrl}/diagnosis/upload/audio`, form, { headers })
	return res.data as UploadImageResponse
}

export const uploadDiagnosisPulse = async (sessionTimestamp: string, blob: Blob, fileName?: string): Promise<UploadImageResponse> => {
	const form = new FormData()
	form.append('session_timestamp', sessionTimestamp)
	form.append('file', blob, fileName || 'pulse.png')
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = {}
	if (token) headers['Authorization'] = `Bearer ${token}`
	const res = await axios.post(`${backendBaseUrl}/diagnosis/upload/pulse`, form, { headers })
	return res.data as UploadImageResponse
}

// Log a skip (暂空) operation for given modality: image | audio | pulse
export const logDiagnosisSkip = async (sessionTimestamp: string, modality: 'image' | 'audio' | 'pulse'): Promise<void> => {
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = { 'Content-Type': 'application/json' }
	if (token) headers['Authorization'] = `Bearer ${token}`
	await axios.post(`${backendBaseUrl}/diagnosis/record/skip`, { session_timestamp: sessionTimestamp, modality }, { headers })
}

export interface ChatTextResponse {
	assistant_text: string
	combined: boolean
	prescription?: {
		diagnosis: string
		date: string
		usage: string
		herbs: { name: string; amount: string }[]
	}
	knowledge_graph_file?: string
}
export const chatDiagnosisText = async (sessionTimestamp: string, text: string): Promise<ChatTextResponse> => {
	const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
	const headers: Record<string, string> = { 'Content-Type': 'application/json' }
	if (token) headers['Authorization'] = `Bearer ${token}`
	const res = await axios.post(`${backendBaseUrl}/diagnosis/chat/text`, { session_timestamp: sessionTimestamp, text }, { headers })
	return res.data as ChatTextResponse
}

export interface LatestFullItem {
  type: string
  operation: string
  analysis?: string
  file?: string
  media_b64?: string
  media_mime?: string
}
export interface LatestFullResponse { items: LatestFullItem[] }
export const fetchDiagnosisLatestFull = async (sessionTimestamp: string): Promise<LatestFullResponse> => {
  const token = localStorage.getItem('LIGHTRAG-API-TOKEN')
  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await axios.get(`${backendBaseUrl}/diagnosis/latest_full`, { params: { session_timestamp: sessionTimestamp }, headers })
  return res.data as LatestFullResponse
}

export interface PulseDemoResponse { count: number; time: number[]; amplitude: number[]; analysis: string }
export const fetchPulseDemo = async (opts?: { limit?: number; downsample?: number }): Promise<PulseDemoResponse> => {
  const params: Record<string, any> = {}
  if (opts?.limit) params.limit = opts.limit
  if (opts?.downsample) params.downsample = opts.downsample
  const res = await axios.get(`${backendBaseUrl}/diagnosis/pulse/demo`, { params })
  return res.data as PulseDemoResponse
}
