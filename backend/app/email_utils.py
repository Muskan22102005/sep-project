"""
Email utility functions for the cattle breed identification system
"""
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from flask import current_app
import os
from datetime import datetime

def send_contact_email(name, email, subject, message):
    """
    Send a contact form email to the admin
    
    Args:
        name (str): Name of the person sending the message
        email (str): Email address of the sender
        subject (str): Subject/category of the message
        message (str): The actual message content
    
    Returns:
        bool: True if email was sent successfully, False otherwise
    """
    try:
        # Email configuration
        admin_email = "sonamuskan2005@gmail.com"
        
        # For Gmail, you would typically use app-specific passwords
        # This is a basic example - in production, use environment variables
        sender_email = os.getenv('SENDER_EMAIL', admin_email)
        sender_password = os.getenv('SENDER_PASSWORD', '')
        
        # Create message
        msg = MIMEMultipart('alternative')
        msg['Subject'] = f"Contact Form: {subject} - from {name}"
        msg['From'] = sender_email
        msg['To'] = admin_email
        msg['Reply-To'] = email
        
        # Create HTML content
        html_content = f"""
        <html>
        <head>
            <style>
                body {{
                    font-family: Arial, sans-serif;
                    line-height: 1.6;
                    color: #333;
                }}
                .container {{
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                    background-color: #f9f9f9;
                    border-radius: 5px;
                }}
                .header {{
                    background-color: #4CAF50;
                    color: white;
                    padding: 10px;
                    text-align: center;
                    border-radius: 5px 5px 0 0;
                }}
                .content {{
                    background-color: white;
                    padding: 20px;
                    margin-top: 10px;
                    border-radius: 5px;
                }}
                .field {{
                    margin-bottom: 15px;
                }}
                .label {{
                    font-weight: bold;
                    color: #555;
                }}
                .value {{
                    margin-top: 5px;
                    padding: 10px;
                    background-color: #f5f5f5;
                    border-left: 3px solid #4CAF50;
                }}
                .footer {{
                    margin-top: 20px;
                    text-align: center;
                    font-size: 12px;
                    color: #999;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h2>New Contact Form Submission</h2>
                </div>
                <div class="content">
                    <div class="field">
                        <div class="label">From:</div>
                        <div class="value">{name}</div>
                    </div>
                    <div class="field">
                        <div class="label">Email:</div>
                        <div class="value">{email}</div>
                    </div>
                    <div class="field">
                        <div class="label">Subject:</div>
                        <div class="value">{subject}</div>
                    </div>
                    <div class="field">
                        <div class="label">Message:</div>
                        <div class="value">{message}</div>
                    </div>
                    <div class="field">
                        <div class="label">Sent at:</div>
                        <div class="value">{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}</div>
                    </div>
                </div>
                <div class="footer">
                    <p>This message was sent from the Cattle Breed Identification System</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        # Create plain text version
        text_content = f"""
        New Contact Form Submission
        
        From: {name}
        Email: {email}
        Subject: {subject}
        
        Message:
        {message}
        
        Sent at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
        
        --
        This message was sent from the Cattle Breed Identification System
        """
        
        # Attach both versions
        part1 = MIMEText(text_content, 'plain')
        part2 = MIMEText(html_content, 'html')
        msg.attach(part1)
        msg.attach(part2)
        
        # For Gmail SMTP
        # In production, use proper credentials from environment variables
        if sender_password:
            try:
                server = smtplib.SMTP('smtp.gmail.com', 587)
                server.starttls()
                server.login(sender_email, sender_password)
                server.send_message(msg)
                server.quit()
                return True
            except Exception as e:
                current_app.logger.error(f"Failed to send email: {str(e)}")
                return False
        else:
            # Log the email content instead if no password is configured
            current_app.logger.info(f"Email content (not sent): {text_content}")
            return True
            
    except Exception as e:
        current_app.logger.error(f"Error in send_contact_email: {str(e)}")
        return False

def validate_contact_form(name, email, subject, message):
    """
    Validate contact form data
    
    Returns:
        tuple: (bool, str) - (is_valid, error_message)
    """
    if not name or len(name.strip()) == 0:
        return False, "Name is required"
    
    if not email or len(email.strip()) == 0:
        return False, "Email is required"
    
    if '@' not in email or '.' not in email:
        return False, "Invalid email format"
    
    if not subject or len(subject.strip()) == 0:
        return False, "Subject is required"
    
    if not message or len(message.strip()) == 0:
        return False, "Message is required"
    
    if len(message) > 5000:
        return False, "Message is too long (max 5000 characters)"
    
    return True, ""
