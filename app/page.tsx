'use client'

import { useState, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  FiSend,
  FiMenu,
  FiX,
  FiCalendar,
  FiFileText,
  FiDollarSign,
  FiUsers,
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiLoader,
  FiPaperclip,
  FiChevronDown,
  FiChevronUp
} from 'react-icons/fi'
import { cn } from '@/lib/utils'

// Agent Configuration
const AGENT_ID = '69883438b662c978044a1580'

// TypeScript Interfaces from Agent Response Schema
interface KBSource {
  [key: string]: any
}

interface AgentMetadata {
  agent_name: string
  timestamp: string
  [key: string]: any
}

interface CollegeAgentResponse {
  response_type: string
  message: string
  kb_sources: KBSource[]
  metadata: AgentMetadata
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  response_type?: string
  kb_sources?: KBSource[]
}

interface Ticket {
  id: string
  type: string
  department: string
  status: 'pending' | 'in-progress' | 'resolved'
  created: Date
  expectedResponse: string
}

interface Appointment {
  id: string
  staff: string
  department: string
  date: string
  time: string
  purpose: string
}

interface StaffMember {
  name: string
  department: string
  role: string
  email: string
}

// Inline Components
function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex w-full mb-4', isUser ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex gap-3 max-w-[80%]', isUser && 'flex-row-reverse')}>
        {/* Avatar */}
        <div className={cn(
          'w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold flex-shrink-0',
          isUser
            ? 'bg-primary text-primary-foreground'
            : 'bg-secondary text-secondary-foreground border border-border'
        )}>
          {isUser ? 'U' : 'A'}
        </div>

        {/* Message Content */}
        <div className={cn(
          'rounded-2xl px-4 py-3 glass-effect border',
          isUser
            ? 'bg-primary/10 border-primary/20'
            : 'bg-card border-border'
        )}>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>

          {/* KB Sources */}
          {message.kb_sources && message.kb_sources.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border/50">
              <p className="text-xs text-muted-foreground font-medium mb-2">Knowledge Base Sources:</p>
              <div className="space-y-1">
                {message.kb_sources.map((source, idx) => (
                  <div key={idx} className="text-xs text-muted-foreground">
                    {typeof source === 'string' ? source : JSON.stringify(source)}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timestamp */}
          <div className={cn('text-xs mt-2', isUser ? 'text-right' : 'text-left', 'text-muted-foreground')}>
            {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>
    </div>
  )
}

function QuickActionChip({ icon: Icon, label, onClick }: { icon: any, label: string, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary hover:bg-secondary/80 border border-border transition-colors text-sm font-medium"
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  )
}

function StatusBadge({ status }: { status: 'pending' | 'in-progress' | 'resolved' }) {
  const colors = {
    pending: 'bg-primary/10 text-primary border-primary/20',
    'in-progress': 'bg-amber-500/10 text-amber-700 border-amber-500/20',
    resolved: 'bg-accent/10 text-accent border-accent/20'
  }

  const icons = {
    pending: FiClock,
    'in-progress': FiLoader,
    resolved: FiCheckCircle
  }

  const Icon = icons[status]

  return (
    <Badge variant="outline" className={cn('capitalize', colors[status])}>
      <Icon className="w-3 h-3 mr-1" />
      {status}
    </Badge>
  )
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <Card className="glass-effect border border-border hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <FiFileText className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">{ticket.type}</span>
          </div>
          <StatusBadge status={ticket.status} />
        </div>
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>Department: {ticket.department}</p>
          <p>Created: {ticket.created.toLocaleDateString()}</p>
          <p>Expected: {ticket.expectedResponse}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function AppointmentCard({ appointment }: { appointment: Appointment }) {
  return (
    <Card className="glass-effect border border-border hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <FiCalendar className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-sm mb-1">{appointment.staff}</h4>
            <p className="text-xs text-muted-foreground mb-1">{appointment.department}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FiClock className="w-3 h-3" />
              <span>{appointment.date} at {appointment.time}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function StaffDirectory() {
  const [expandedDept, setExpandedDept] = useState<string | null>(null)

  const departments = [
    {
      name: 'Registrar Office',
      staff: [
        { name: 'Dr. Sarah Johnson', role: 'Registrar', email: 'sarah.j@college.edu' },
        { name: 'Michael Chen', role: 'Assistant Registrar', email: 'michael.c@college.edu' }
      ]
    },
    {
      name: 'Accounts & Finance',
      staff: [
        { name: 'Robert Williams', role: 'Chief Accountant', email: 'robert.w@college.edu' },
        { name: 'Emily Davis', role: 'Finance Officer', email: 'emily.d@college.edu' }
      ]
    },
    {
      name: 'Student Services',
      staff: [
        { name: 'Dr. Lisa Anderson', role: 'Counselor', email: 'lisa.a@college.edu' },
        { name: 'James Martinez', role: 'Receptionist', email: 'james.m@college.edu' }
      ]
    },
    {
      name: 'Administration',
      staff: [
        { name: 'Dr. Patricia Brown', role: 'Principal', email: 'patricia.b@college.edu' }
      ]
    }
  ]

  return (
    <div className="space-y-2">
      {departments.map((dept) => (
        <div key={dept.name} className="border border-border rounded-lg glass-effect overflow-hidden">
          <button
            onClick={() => setExpandedDept(expandedDept === dept.name ? null : dept.name)}
            className="w-full px-4 py-3 flex items-center justify-between hover:bg-secondary/50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <FiUsers className="w-4 h-4 text-primary" />
              <span className="font-medium text-sm">{dept.name}</span>
            </div>
            {expandedDept === dept.name ? (
              <FiChevronUp className="w-4 h-4" />
            ) : (
              <FiChevronDown className="w-4 h-4" />
            )}
          </button>

          {expandedDept === dept.name && (
            <div className="px-4 pb-3 space-y-2">
              {dept.staff.map((member) => (
                <div key={member.email} className="p-3 rounded-lg bg-secondary/30 border border-border/50">
                  <p className="font-semibold text-sm">{member.name}</p>
                  <p className="text-xs text-muted-foreground">{member.role}</p>
                  <p className="text-xs text-primary mt-1">{member.email}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function AppointmentModal({ isOpen, onClose, onSchedule }: {
  isOpen: boolean
  onClose: () => void
  onSchedule: (staff: string, date: string, time: string, purpose: string) => void
}) {
  const [selectedStaff, setSelectedStaff] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedTime, setSelectedTime] = useState('')
  const [purpose, setPurpose] = useState('')

  const staffOptions = [
    { value: 'sarah-johnson', label: 'Dr. Sarah Johnson - Registrar' },
    { value: 'robert-williams', label: 'Robert Williams - Chief Accountant' },
    { value: 'lisa-anderson', label: 'Dr. Lisa Anderson - Counselor' },
    { value: 'patricia-brown', label: 'Dr. Patricia Brown - Principal' }
  ]

  const timeSlots = [
    '9:00 AM', '10:00 AM', '11:00 AM', '2:00 PM', '3:00 PM', '4:00 PM'
  ]

  const handleSubmit = () => {
    if (selectedStaff && selectedDate && selectedTime && purpose) {
      const staffLabel = staffOptions.find(s => s.value === selectedStaff)?.label || selectedStaff
      onSchedule(staffLabel, selectedDate, selectedTime, purpose)
      // Reset form
      setSelectedStaff('')
      setSelectedDate('')
      setSelectedTime('')
      setPurpose('')
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-lg glass-effect border border-border">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle className="text-xl">Schedule Appointment</CardTitle>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <FiX className="w-5 h-5" />
          </button>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {/* Staff Selection */}
          <div>
            <label className="text-sm font-medium mb-2 block">Select Staff Member</label>
            <select
              value={selectedStaff}
              onChange={(e) => setSelectedStaff(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
            >
              <option value="">Choose staff...</option>
              {staffOptions.map((staff) => (
                <option key={staff.value} value={staff.value}>{staff.label}</option>
              ))}
            </select>
          </div>

          {/* Date Selection */}
          <div>
            <label className="text-sm font-medium mb-2 block">Select Date</label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
            />
          </div>

          {/* Time Selection */}
          <div>
            <label className="text-sm font-medium mb-2 block">Select Time</label>
            <div className="grid grid-cols-3 gap-2">
              {timeSlots.map((time) => (
                <button
                  key={time}
                  onClick={() => setSelectedTime(time)}
                  className={cn(
                    'px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                    selectedTime === time
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-secondary border-border hover:bg-secondary/80'
                  )}
                >
                  {time}
                </button>
              ))}
            </div>
          </div>

          {/* Purpose */}
          <div>
            <label className="text-sm font-medium mb-2 block">Purpose of Meeting</label>
            <textarea
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Describe the reason for your appointment..."
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm min-h-[100px] resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleSubmit}
              disabled={!selectedStaff || !selectedDate || !selectedTime || !purpose}
              className="flex-1"
            >
              <FiCalendar className="w-4 h-4 mr-2" />
              Schedule Appointment
            </Button>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Main Component
export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Welcome message
  useEffect(() => {
    const welcomeMessage: Message = {
      id: 'welcome',
      role: 'assistant',
      content: 'Hello! I\'m your College Admin Assistant. I can help you with:\n\n• Fee information and payment details\n• Scheduling appointments with staff\n• Requesting documents and transcripts\n• Contact information for departments\n• College policies and procedures\n\nHow can I assist you today?',
      timestamp: new Date(),
      response_type: 'answer',
      kb_sources: []
    }
    setMessages([welcomeMessage])
  }, [])

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: inputValue,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      const result = await callAIAgent(inputValue, AGENT_ID)

      if (result.success && result.response.result) {
        const agentResponse = result.response.result as CollegeAgentResponse

        const assistantMessage: Message = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: agentResponse.message || 'I received your message.',
          timestamp: new Date(),
          response_type: agentResponse.response_type,
          kb_sources: agentResponse.kb_sources || []
        }

        setMessages(prev => [...prev, assistantMessage])

        // Handle different response types
        if (agentResponse.response_type === 'ticket_created') {
          // Create a mock ticket
          const newTicket: Ticket = {
            id: `TKT-${Date.now()}`,
            type: 'Document Request',
            department: 'Registrar Office',
            status: 'pending',
            created: new Date(),
            expectedResponse: '2-3 business days'
          }
          setTickets(prev => [...prev, newTicket])
        }

        if (agentResponse.response_type === 'appointment_scheduled') {
          // Create a mock appointment
          const newAppointment: Appointment = {
            id: `APT-${Date.now()}`,
            staff: 'Staff Member',
            department: 'Administration',
            date: new Date().toLocaleDateString(),
            time: '10:00 AM',
            purpose: 'Meeting scheduled via chat'
          }
          setAppointments(prev => [...prev, newAppointment])
        }
      } else {
        const errorMessage: Message = {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: 'I apologize, but I encountered an issue processing your request. Please try again.',
          timestamp: new Date()
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'I apologize, but I encountered a technical error. Please try again in a moment.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleQuickAction = (action: string) => {
    if (action === 'schedule') {
      setIsAppointmentModalOpen(true)
    } else {
      setInputValue(action)
      inputRef.current?.focus()
    }
  }

  const handleScheduleAppointment = (staff: string, date: string, time: string, purpose: string) => {
    const newAppointment: Appointment = {
      id: `APT-${Date.now()}`,
      staff,
      department: staff.includes('Registrar') ? 'Registrar Office' : 'Administration',
      date,
      time,
      purpose
    }
    setAppointments(prev => [...prev, newAppointment])

    // Add confirmation message
    const confirmMessage: Message = {
      id: `confirm-${Date.now()}`,
      role: 'assistant',
      content: `Your appointment with ${staff} has been scheduled for ${date} at ${time}. You will receive a confirmation email shortly.`,
      timestamp: new Date(),
      response_type: 'appointment_scheduled'
    }
    setMessages(prev => [...prev, confirmMessage])
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <div className="min-h-screen gradient-bg">
      <div className="h-screen flex overflow-hidden">
        {/* Sidebar */}
        <div className={cn(
          'w-80 glass-effect border-r border-border flex-shrink-0 flex flex-col transition-all duration-300',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full absolute lg:relative lg:translate-x-0',
          'z-30 h-full'
        )}>
          {/* Sidebar Header */}
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h2 className="font-bold text-lg">Quick Access</h2>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden text-muted-foreground hover:text-foreground"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>

          {/* Sidebar Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {/* Active Tickets */}
            <div>
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <FiFileText className="w-4 h-4 text-primary" />
                Active Tickets ({tickets.length})
              </h3>
              {tickets.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active tickets</p>
              ) : (
                <div className="space-y-2">
                  {tickets.map((ticket) => (
                    <TicketCard key={ticket.id} ticket={ticket} />
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Appointments */}
            <div>
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <FiCalendar className="w-4 h-4 text-primary" />
                Upcoming Appointments ({appointments.length})
              </h3>
              {appointments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming appointments</p>
              ) : (
                <div className="space-y-2">
                  {appointments.map((appointment) => (
                    <AppointmentCard key={appointment.id} appointment={appointment} />
                  ))}
                </div>
              )}
            </div>

            {/* Staff Directory */}
            <div>
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <FiUsers className="w-4 h-4 text-primary" />
                Staff Directory
              </h3>
              <StaffDirectory />
            </div>
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <div className="glass-effect border-b border-border p-4 flex items-center gap-3 flex-shrink-0">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="lg:hidden text-muted-foreground hover:text-foreground"
            >
              <FiMenu className="w-5 h-5" />
            </button>

            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg flex-shrink-0">
              CA
            </div>

            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-lg">College Admin Assistant</h1>
              <p className="text-sm text-muted-foreground">Ask about fees, schedule appointments, request documents</p>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="flex gap-3 max-w-[80%]">
                  <div className="w-8 h-8 rounded-full bg-secondary text-secondary-foreground border border-border flex items-center justify-center text-sm font-semibold flex-shrink-0">
                    A
                  </div>
                  <div className="rounded-2xl px-4 py-3 glass-effect border border-border">
                    <div className="flex items-center gap-2">
                      <FiLoader className="w-4 h-4 animate-spin text-primary" />
                      <span className="text-sm text-muted-foreground">Thinking...</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Actions */}
          <div className="px-4 py-3 border-t border-border glass-effect">
            <div className="flex flex-wrap gap-2 mb-3">
              <QuickActionChip
                icon={FiCalendar}
                label="Schedule Appointment"
                onClick={() => handleQuickAction('schedule')}
              />
              <QuickActionChip
                icon={FiFileText}
                label="Request Document"
                onClick={() => handleQuickAction('I need to request a transcript')}
              />
              <QuickActionChip
                icon={FiDollarSign}
                label="Fee Information"
                onClick={() => handleQuickAction('What are the tuition fees?')}
              />
              <QuickActionChip
                icon={FiUsers}
                label="Contact Directory"
                onClick={() => handleQuickAction('Show me the staff directory')}
              />
            </div>
          </div>

          {/* Input Section */}
          <div className="p-4 glass-effect border-t border-border flex-shrink-0">
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <textarea
                  ref={inputRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask about fees, schedule appointment, request documents..."
                  className="w-full px-4 py-3 rounded-lg border border-input bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring min-h-[52px] max-h-[120px]"
                  rows={1}
                  maxLength={500}
                />
              </div>
              <Button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isLoading}
                size="lg"
                className="h-[52px] w-[52px] p-0"
              >
                <FiSend className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
              <span>Press Enter to send, Shift+Enter for new line</span>
              <span>{inputValue.length}/500</span>
            </div>
          </div>
        </div>
      </div>

      {/* Appointment Modal */}
      <AppointmentModal
        isOpen={isAppointmentModalOpen}
        onClose={() => setIsAppointmentModalOpen(false)}
        onSchedule={handleScheduleAppointment}
      />

      {/* Sidebar Overlay for Mobile */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  )
}
