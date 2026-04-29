import { useState } from 'react'
import { useKV } from '@github/spark/hooks'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Toaster, toast } from 'sonner'
import { GithubLogo } from '@phosphor-icons/react'
import { TenderUpload } from '@/components/TenderUpload'
import { CriteriaTable } from '@/components/CriteriaTable'
import { BidderUpload } from '@/components/BidderUpload'
import { EvaluationReport } from '@/components/EvaluationReport'
import { PipelineStatusBar } from '@/components/PipelineStatus'
import { runBackendEvaluationPipeline, safeGithubUrl } from '@/lib/backendApi'
import type { Criterion, BidderSubmission, BidderEvaluation, PipelineStatus } from '@/lib/types'

function App() {
  const githubUrl = safeGithubUrl(import.meta.env.VITE_GITHUB_REPO_URL)
  const [tenderId, setTenderId] = useState<string | null>(null)
  const [criteria, setCriteria] = useKV<Criterion[]>('tender-criteria', [])
  const [bidderSubmissions, setBidderSubmissions] = useState<BidderSubmission[]>([])
  const [evaluations, setEvaluations] = useKV<BidderEvaluation[]>('evaluation-results', [])
  const [activeTab, setActiveTab] = useState('upload')
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus>({
    current_agent: 0,
    agent_name: '',
    status: 'idle',
    progress: 0,
    message: 'Ready to begin evaluation'
  })

  const handleCriteriaExtracted = (payload: { tenderId: string; criteria: Criterion[] }) => {
    setTenderId(payload.tenderId)
    const extractedCriteria = payload.criteria
    setCriteria(() => extractedCriteria)
    toast.success(`Successfully extracted ${extractedCriteria.length} criteria`)
    setActiveTab('bidders')
  }

  const handleBiddersReady = (bidders: BidderSubmission[]) => {
    setBidderSubmissions(bidders)
  }

  const handleRunEvaluation = async () => {
    if (!tenderId) {
      toast.error('Please upload a tender and extract criteria first')
      return
    }

    if (!criteria || criteria.length === 0) {
      toast.error('Please extract criteria first')
      return
    }

    if (bidderSubmissions.length === 0 || bidderSubmissions.every(b => b.documents.length === 0)) {
      toast.error('Please upload bidder documents')
      return
    }

    setPipelineStatus({
      current_agent: 2,
      agent_name: 'OCR Processor',
      status: 'running',
      progress: 20,
      message: 'Processing bidder documents...'
    })

    setActiveTab('report')

    try {
      const results = await runBackendEvaluationPipeline(
        tenderId,
        criteria,
        bidderSubmissions,
        (status) => {
          setPipelineStatus(prev => ({
            current_agent: status.current_agent ?? prev.current_agent,
            agent_name: status.agent_name ?? prev.agent_name,
            status: status.status ?? prev.status,
            progress: status.progress ?? prev.progress,
            message: status.message ?? prev.message
          }))
        }
      )

      setEvaluations(() => results)

      setPipelineStatus({
        current_agent: 8,
        agent_name: 'Review Router',
        status: 'completed',
        progress: 100,
        message: 'Evaluation completed successfully'
      })

      toast.success('Evaluation completed')
    } catch (error) {
      console.error('Evaluation failed:', error)
      toast.error('Evaluation failed. Please try again.')
      setPipelineStatus({
        current_agent: 0,
        agent_name: '',
        status: 'error',
        progress: 0,
        message: 'Evaluation failed'
      })
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Toaster position="top-right" />
      
      <div className="border-b bg-primary">
        <div className="container mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-semibold text-primary-foreground tracking-tight">
                CRPF Tender Evaluation Platform
              </h1>
              <p className="text-sm text-primary-foreground/80 mt-1">
                Multi-Agent AI System for Government Procurement Evaluation
              </p>
            </div>
            <div className="text-right">
              <Button asChild variant="secondary" size="sm" className="mb-3">
                <a href={githubUrl} target="_blank" rel="noopener noreferrer">
                  <GithubLogo size={16} className="mr-2" />
                  View GitHub
                </a>
              </Button>
              <div className="text-xs uppercase tracking-wider text-primary-foreground/60 font-medium">
                Central Reserve Police Force
              </div>
              <div className="text-sm text-primary-foreground/80 mt-1">
                Ministry of Home Affairs, Government of India
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-8 py-8">
        {pipelineStatus.status !== 'idle' && (
          <div className="mb-8">
            <PipelineStatusBar status={pipelineStatus} />
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="upload">Upload Tender</TabsTrigger>
            <TabsTrigger value="bidders">Bidder Submissions</TabsTrigger>
            <TabsTrigger value="report">Evaluation Report</TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-8">
            <TenderUpload onCriteriaExtracted={handleCriteriaExtracted} />
            {criteria && criteria.length > 0 && <CriteriaTable criteria={criteria} />}
          </TabsContent>

          <TabsContent value="bidders">
            <BidderUpload
              tenderId={tenderId}
              onBiddersReady={handleBiddersReady}
              onRunEvaluation={handleRunEvaluation}
              hasSubmissions={bidderSubmissions.some(b => b.documents.length > 0)}
            />
          </TabsContent>

          <TabsContent value="report">
            <EvaluationReport criteria={criteria || []} evaluations={evaluations || []} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

export default App
