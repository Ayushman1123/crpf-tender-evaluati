import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { CheckCircle } from '@phosphor-icons/react'
import type { PipelineStatus } from '@/lib/types'

interface PipelineStatusBarProps {
  status: PipelineStatus
}

const AGENTS = [
  { id: 1, name: 'Tender Parser', short: 'Parser' },
  { id: 2, name: 'OCR Processor', short: 'OCR' },
  { id: 3, name: 'Criteria Matcher', short: 'Matcher' },
  { id: 4, name: 'Verdict Scorer', short: 'Verdict' },
  { id: 5, name: 'Risk Analyzer', short: 'Risk' },
  { id: 6, name: 'Compliance Reviewer', short: 'Compliance' },
  { id: 7, name: 'Fraud Signal Detector', short: 'Fraud' },
  { id: 8, name: 'Review Router', short: 'Review' }
]

export function PipelineStatusBar({ status }: PipelineStatusBarProps) {
  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium">Evaluation Pipeline</h3>
            <p className="text-sm text-muted-foreground mt-1">{status.message}</p>
          </div>
          {status.status === 'running' && (
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 bg-accent rounded-full animate-pulse" />
              <span className="text-sm font-medium text-accent">Processing...</span>
            </div>
          )}
          {status.status === 'completed' && (
            <div className="flex items-center gap-2 text-accent">
              <CheckCircle size={20} weight="fill" />
              <span className="text-sm font-medium">Completed</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {AGENTS.map((agent, index) => (
            <div key={agent.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center gap-1 flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-mono font-medium transition-all ${
                    agent.id < status.current_agent
                      ? 'bg-accent text-accent-foreground'
                      : agent.id === status.current_agent && status.status === 'running'
                      ? 'bg-primary text-primary-foreground animate-pulse'
                      : agent.id === status.current_agent && status.status === 'completed'
                      ? 'bg-accent text-accent-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {agent.id < status.current_agent || (agent.id === status.current_agent && status.status === 'completed') ? (
                    <CheckCircle size={20} weight="fill" />
                  ) : (
                    agent.id
                  )}
                </div>
                <span className="text-xs font-medium text-center">{agent.short}</span>
              </div>
              {index < AGENTS.length - 1 && (
                <div className="flex-1 h-0.5 bg-border relative">
                  <div
                    className={`absolute left-0 top-0 h-full transition-all duration-500 ${
                      agent.id < status.current_agent ? 'bg-accent w-full' : 'bg-border w-0'
                    }`}
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        {status.status === 'running' && (
          <Progress value={status.progress} className="h-2" />
        )}
      </div>
    </Card>
  )
}
