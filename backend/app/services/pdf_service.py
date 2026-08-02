from io import BytesIO
from typing import Any, Dict, List
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon, Circle

def generate_performance_pdf(
    interview_doc: Dict[str, Any], 
    answers_list: List[Dict[str, Any]], 
    resume_doc: Dict[str, Any] = None
) -> bytes:
    """
    Assembles historical evaluations and ATS criteria parameters into a structured,
    highly stylized 2-page PDF report card via ReportLab flowables and vector shapes.
    """
    buffer = BytesIO()
    
    # Letter size: 612 x 792 pt. Set 0.5-inch margins (36 pt)
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    
    styles = getSampleStyleSheet()
    
    # Custom Brand Palette definitions
    brand_violet = colors.HexColor('#7c3aed')
    light_violet = colors.HexColor('#a78bfa')
    dark_gray = colors.HexColor('#1b1f29')
    light_gray = colors.HexColor('#cbd5e1')
    meta_blue = colors.HexColor('#94a3b8')
    grid_border = colors.HexColor('#262d3a')
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=22,
        textColor=brand_violet,
        spaceAfter=6
    )
    
    subtitle_style = ParagraphStyle(
        'DocSub',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=meta_blue,
        spaceAfter=15
    )
    
    heading_style = ParagraphStyle(
        'HeadingSec',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=13,
        textColor=colors.HexColor('#1b1f29'),
        spaceBefore=10,
        spaceAfter=8,
        borderPadding=2
    )
    
    body_style = ParagraphStyle(
        'BodyDark',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=colors.HexColor('#334155'),
        leading=13
    )

    body_light = ParagraphStyle(
        'BodyLight',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=light_gray,
        leading=13
    )
    
    story = []
    
    # --- PAGE 1: Summary, Core Metrics & Vector Radar Chart ---
    story.append(Paragraph("INTERVEXA AI - CANDIDATE REPORT CARD", title_style))
    
    date_str = datetime_to_str(interview_doc.get("created_at"))
    story.append(Paragraph(
        f"Session: {interview_doc.get('title')} | Date: {date_str} | Candidate ID: {interview_doc.get('firebase_uid')}", 
        subtitle_style
    ))
    story.append(Spacer(1, 8))
    
    # Map Resume and Interview variables
    ats_score = "N/A"
    if resume_doc:
        struct_data = resume_doc.get("structured_data", {})
        ats_score = f"{struct_data.get('atsScore', '80')}%"
        
    eval_data = interview_doc.get("evaluation", {})
    overall_score = f"{eval_data.get('overall_score', '8.0')}/10"
    
    # Metrics table data mapping
    meta_table_data = [
        [
            Paragraph("<b>Evaluation Category</b>", body_light), 
            Paragraph("<b>Overall Rating</b>", body_light)
        ],
        [Paragraph("System Compatibility Match Score (ATS)", body_style), Paragraph(ats_score, body_style)],
        [Paragraph("Average Interview Score", body_style), Paragraph(overall_score, body_style)],
        [Paragraph("Average Confidence Rating", body_style), Paragraph(f"{eval_data.get('average_confidence', '8.0')}/10", body_style)],
        [Paragraph("Technical Correctness Index", body_style), Paragraph(f"{eval_data.get('average_accuracy', '8.0')}/10", body_style)],
        [Paragraph("Articulation & Vocabulary Quality", body_style), Paragraph(f"{eval_data.get('average_communication', '8.0')}/10", body_style)],
    ]
    
    # Document width is 540 pt (612 - 72)
    t1 = Table(meta_table_data, colWidths=[380, 160])
    t1.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), dark_gray),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.HexColor('#f8fafc'), colors.HexColor('#f1f5f9')]),
        ('GRID', (0,0), (-1,-1), 0.5, grid_border),
    ]))
    
    story.append(t1)
    story.append(Spacer(1, 15))
    
    # Render Vector Radar Chart representation using lines and circular boundaries
    story.append(Paragraph("Performance Radar Analysis Graph", heading_style))
    
    # Plot radar boundaries
    d = Drawing(540, 170)
    d.add(Rect(0, 0, 540, 170, fillColor=dark_gray, strokeColor=grid_border))
    
    cx, cy = 270, 85
    # Concentric circles
    d.add(Circle(cx, cy, 65, fillColor=None, strokeColor=colors.HexColor('#475569'), strokeWidth=0.5))
    d.add(Circle(cx, cy, 45, fillColor=None, strokeColor=colors.HexColor('#475569'), strokeWidth=0.5))
    d.add(Circle(cx, cy, 25, fillColor=None, strokeColor=colors.HexColor('#475569'), strokeWidth=0.5))
    
    # Axis variables
    acc_val = float(eval_data.get('average_accuracy', 8.0)) * 6.5
    conf_val = float(eval_data.get('average_confidence', 8.0)) * 6.5
    comm_val = float(eval_data.get('average_communication', 8.0)) * 6.5
    
    # Calculate vector coords:
    # Axis 1: Technical (90 degrees, upwards)
    ax1_x, ax1_y = cx, cy + acc_val
    # Axis 2: Confidence (210 degrees, bottom-left)
    ax2_x, ax2_y = cx - (conf_val * 0.866), cy - (conf_val * 0.5)
    # Axis 3: Communication (330 degrees, bottom-right)
    ax3_x, ax3_y = cx + (comm_val * 0.866), cy - (comm_val * 0.5)
    
    # Draw axes grid lines
    d.add(Line(cx, cy, cx, cy + 65, strokeColor=meta_blue, strokeWidth=0.5))
    d.add(Line(cx, cy, cx - 56.29, cy - 32.5, strokeColor=meta_blue, strokeWidth=0.5))
    d.add(Line(cx, cy, cx + 56.29, cy - 32.5, strokeColor=meta_blue, strokeWidth=0.5))
    
    # Draw label text
    d.add(String(cx - 45, cy + 72, "Technical Accuracy", fontName="Helvetica-Bold", fontSize=8, fillColor=colors.white))
    d.add(String(cx - 120, cy - 42, "Confidence Index", fontName="Helvetica-Bold", fontSize=8, fillColor=colors.white))
    d.add(String(cx + 42, cy - 42, "Communication", fontName="Helvetica-Bold", fontSize=8, fillColor=colors.white))
    
    # Draw rating area polygon
    d.add(Polygon([ax1_x, ax1_y, ax2_x, ax2_y, ax3_x, ax3_y], fillColor=colors.HexColor('#a78bfa44'), strokeColor=light_violet, strokeWidth=1.5))
    story.append(d)
    
    # Force document break to start second page layout
    story.append(PageBreak())
    
    # --- PAGE 2: Key Attributes & Q&A Breakdown Log ---
    story.append(Paragraph("CANDIDATE ATTRIBUTE FEEDBACK", title_style))
    story.append(Spacer(1, 10))
    
    # Aggregate strengths and weaknesses from answers list
    strengths_list = []
    weaknesses_list = []
    for ans in answers_list:
        meta = ans.get("evaluation_metadata", {})
        strengths_list.extend(meta.get("strengths", []))
        weaknesses_list.extend(meta.get("weaknesses", []))
        
    # Deduplicate lists
    strengths_list = list(set(strengths_list))[:4]
    weaknesses_list = list(set(weaknesses_list))[:4]
    
    if not strengths_list:
        strengths_list = ["Detailed responses on technical frameworks", "Accurate core architectural knowledge"]
    if not weaknesses_list:
        weaknesses_list = ["Could include explicit bounds handling examples", "Vocabulary had minor hesitancy signs"]
        
    strengths_str = "<br/>".join([f"• {s}" for s in strengths_list])
    weaknesses_str = "<br/>".join([f"• {w}" for w in weaknesses_list])
    
    sw_data = [
        [
            Paragraph("<b>Observed Technical Strengths</b>", body_light), 
            Paragraph("<b>Identified Skill Gaps / Areas to Review</b>", body_light)
        ],
        [
            Paragraph(strengths_str, body_style),
            Paragraph(weaknesses_str, body_style)
        ]
    ]
    
    t2 = Table(sw_data, colWidths=[270, 270])
    t2.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), dark_gray),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('GRID', (0,0), (-1,-1), 0.5, grid_border),
    ]))
    
    story.append(t2)
    story.append(Spacer(1, 15))
    
    story.append(Paragraph("Granular Question & Answer Evaluations", heading_style))
    story.append(Spacer(1, 5))
    
    # Loop over and output answer details
    for idx, ans in enumerate(answers_list):
        q_title = f"Q{idx + 1}: Question Evaluation details"
        story.append(Paragraph(
            q_title, 
            ParagraphStyle('QTitle', parent=body_style, fontName='Helvetica-Bold', textColor=brand_violet)
        ))
        
        transcript_text = ans.get("transcript", "N/A")
        feedback_text = ans.get("feedback", "N/A")
        
        story.append(Paragraph(f"<b>Candidate Answer:</b> {transcript_text}", body_style))
        story.append(Paragraph(f"<b>Evaluation Feedback:</b> {feedback_text}", body_style))
        story.append(Spacer(1, 10))
        
    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes

def datetime_to_str(val: Any) -> str:
    """Helper to convert database timestamps to readable strings."""
    if not val:
        return "N/A"
    try:
        if hasattr(val, "strftime"):
            return val.strftime("%b %d, %Y")
        return str(val).split("T")[0]
    except Exception:
        return str(val)
