export interface Tender {
	id: string;
	name: string;
	description?: string;
	fileUrl: string;
	uploadedBy?: string;
	uploadedAt: Date;
	status: 'pending' | 'criteria_extracted' | 'evaluated';
}

export interface EvaluationCriteria {
	id: string;
	tenderId: string;
	name: string;
	description: string;
	type: 'document' | 'numeric' | 'boolean' | 'text';
	mandatory: boolean;
	threshold?: number;
	unit?: string;
	updatedAt?: Date;
}

export interface Bidder {
	id: string;
	tenderId: string;
	name: string;
	email?: string;
	phone?: string;
	registrationNumber?: string;
	documents: string[];
}

export interface BidderDocument {
	id: string;
	bidderId: string;
	tenderId: string;
	fileName: string;
	fileUrl: string;
	fileType: string;
	documentType?: string;
	uploadedAt: Date;
	ocrProcessed: boolean;
	extractedText?: string;
	ocrConfidence?: number;
}
