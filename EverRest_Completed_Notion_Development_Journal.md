# EverRest -- Project Development Journal

**Project:** EverRest -- Smart Cemetery Management and Digital Memorial
Platform\
**Project status:** Completed and working\
**Documentation type:** Project Development Journal\
**Technology stack:** React.js, Vite, JavaScript, Tailwind CSS,
Supabase, PostgreSQL, Supabase Storage, GitHub, Vercel

------------------------------------------------------------------------

## 1. Project Overview

EverRest is a web-based Smart Cemetery Management and Digital Memorial
Platform. It provides a centralized system for managing cemetery
information and helps families and visitors access digital memorial
information.

The platform combines cemetery administration, plot management,
deceased-person records, memorial pages, QR-code access, and premium
multimedia features in one application.

The application has been implemented, integrated, and tested. The main
project features are working as expected.

### Project Objectives

-   Digitize cemetery information and management activities.
-   Organize cemetery locations into cemeteries, sections, rows, and
    plots.
-   Make cemetery plots and memorial information easier to find.
-   Provide digital memorial pages for deceased individuals.
-   Allow visitors to access an individual memorial through its QR code.
-   Provide role-based access to administrative features.
-   Support secure storage and controlled access to memorial media.
-   Deliver a responsive web application accessible through a browser.

## 2. Technologies and Tools

  Technology / Tool                   Purpose
  ----------------------------------- --------------------------------------------
  React.js                            Frontend user interface
  Vite                                Development server and build tool
  JavaScript                          Application functionality
  Tailwind CSS                        Responsive styling
  Supabase Auth                       User registration and authentication
  PostgreSQL                          Application database
  Supabase Row Level Security (RLS)   Database access control
  Supabase Storage                    Memorial image, audio, and video storage
  GitHub                              Source-code management and version control
  Vercel                              Application hosting and deployment
  Visual Studio Code                  Development environment

## 3. Development Phases and Completed Work

### Phase 1 -- Project Setup and Frontend Foundation

-   Created the React application using Vite.
-   Organized the project structure and reusable components.
-   Configured Tailwind CSS.
-   Developed the main application layout and navigation.
-   Implemented responsive page layouts and user interface elements.

**Status: Completed**

### Phase 2 -- Supabase Database and Backend Setup

-   Connected the application to Supabase.
-   Set up the PostgreSQL database structure for the application.
-   Organized the database entities and relationships needed by the
    platform.
-   Configured the application to communicate with Supabase.
-   Applied database access policies where required.

**Status: Completed**

### Phase 3 -- Authentication and Role-Based Access

-   Implemented user registration and login using Supabase
    Authentication.
-   Connected authenticated users to their application profiles.
-   Implemented role-based access for protected application areas.
-   Added access restrictions for administrative functionality.
-   Tested the authentication flow and protected pages.

**Status: Completed**

### Phase 4 -- Cemetery and Plot Management

-   Implemented cemetery information management.
-   Added the structure for sections, rows, and plots.
-   Connected cemetery location data with the related sections, rows,
    and plots.
-   Implemented the relevant listing and detail views.
-   Tested the cemetery and plot management workflow.

**Status: Completed**

### Phase 5 -- Cemetery Map and Plot Navigation

-   Implemented the cemetery map interface.
-   Connected map information with cemetery and plot records.
-   Added plot location and navigation-related information.
-   Tested map display and plot selection/navigation workflows.

**Status: Completed**

### Phase 6 -- Deceased Records and Digital Memorial Pages

-   Implemented deceased-person record management.
-   Connected deceased records with their cemetery and plot information.
-   Developed individual digital memorial pages.
-   Added memorial information and related content sections.
-   Tested record creation, retrieval, and memorial page display.

**Status: Completed**

### Phase 7 -- QR Code Generation and Scanning

-   Implemented QR-code generation for individual memorial records.
-   Implemented the QR scanning/access workflow.
-   Connected QR destinations to the corresponding individual memorial
    pages.
-   Tested QR access to confirm that the correct memorial page opens.

**Status: Completed**

### Phase 8 -- Premium Multimedia Features

-   Implemented memorial media functionality.
-   Integrated Supabase Storage for media files.
-   Connected media records and file locations with the application
    database.
-   Implemented the premium media access workflow.
-   Tested the media interface and access behavior.

**Status: Completed**

### Phase 9 -- Integration, Testing, and Deployment

-   Integrated the developed modules into the main application.
-   Checked navigation between the main application pages.
-   Tested the main user and administrative workflows.
-   Checked the Supabase connection and database interactions.
-   Verified the deployed application through Vercel.
-   Confirmed that the application is accessible through a web browser.

**Status: Completed**

## 4. Main Features of EverRest

  -----------------------------------------------------------------------
  Feature                 Description             Status
  ----------------------- ----------------------- -----------------------
  User registration and   Allows users to access  Completed
  login                   the platform            

  Role-based access       Controls access to      Completed
                          protected features      

  Cemetery management     Organizes cemetery      Completed
                          information             

  Section and row         Organizes cemetery      Completed
  management              locations               

  Plot management         Stores and displays     Completed
                          plot information        

  Cemetery map            Provides a visual       Completed
                          cemetery location       
                          interface               

  Deceased records        Manages deceased-person Completed
                          information             

  Digital memorial pages  Displays individual     Completed
                          memorial information    

  QR-code generation      Creates QR access for   Completed
                          memorial records        

  QR scanning             Opens the corresponding Completed
                          memorial page           

  Memorial photos         Displays memorial image Completed
                          content                 

  Premium multimedia      Supports premium        Completed
                          audio/video content     

  Database access control Uses Supabase           Completed
                          permissions and RLS     

  Web deployment          Makes the application   Completed
                          available online        
  -----------------------------------------------------------------------

## 5. User Roles

### Platform Administrator

Responsible for platform-level administration and management functions.

### Cemetery Administrator

Responsible for managing cemetery-related information, plots, and
deceased records within the permitted scope.

### Family Member

Can access relevant memorial information and use the available
family-facing features.

### Public Visitor

Can browse publicly available cemetery and memorial information and
access memorial pages through supported links or QR codes.

## 6. Database and Storage

EverRest uses Supabase as its backend platform.

-   **Supabase Authentication** manages user authentication.
-   **PostgreSQL** stores structured application data, including
    cemetery, plot, user, and memorial records.
-   **Row Level Security (RLS)** controls which records can be accessed
    or modified by different users.
-   **Supabase Storage** stores uploaded media files.
-   Database records maintain the information needed by the application
    to associate media with the relevant memorial.

## 7. Testing and Verification

The application was tested during development and integration. The
following major workflows were checked and are working as expected.

  -----------------------------------------------------------------------
  Test ID           Test area         Verification      Result
  ----------------- ----------------- ----------------- -----------------
  TC-01             Application       Open the          Passed
                    access            application in a  
                                      browser           

  TC-02             Registration      Register a user   Passed
                                      account           

  TC-03             Login             Sign in with      Passed
                                      valid account     
                                      credentials       

  TC-04             Protected pages   Check access to   Passed
                                      protected         
                                      application areas 

  TC-05             Cemetery          View cemetery     Passed
                    information       information       

  TC-06             Sections and rows View the cemetery Passed
                                      structure         

  TC-07             Plot information  View plot         Passed
                                      information and   
                                      details           

  TC-08             Cemetery map      Open and use the  Passed
                                      map interface     

  TC-09             Deceased records  Create and view   Passed
                                      deceased-person   
                                      records           

  TC-10             Memorial pages    Open individual   Passed
                                      memorial pages    

  TC-11             QR code           Scan a memorial   Passed
                                      QR code and open  
                                      its page          

  TC-12             Memorial media    View available    Passed
                                      memorial media    

  TC-13             Premium media     Check the premium Passed
                                      media access      
                                      workflow          

  TC-14             Database          Verify            Passed
                    connection        application data  
                                      interactions with 
                                      Supabase          

  TC-15             Deployment        Open the deployed Passed
                                      website           

  TC-16             Responsive        Check the         Passed
                    interface         application on    
                                      different screen  
                                      sizes/devices     
  -----------------------------------------------------------------------

**Overall testing result:** The main application workflows and
implemented features were tested successfully. The project is currently
working as expected.

## 8. Deployment and Version Control

### GitHub

The project source code is maintained in GitHub for version control and
development management.

**Repository:** https://github.com/zilom365/Everrest

### Vercel

The application is deployed through Vercel and can be accessed through
its configured deployment URL.

**Deployment platform:** Vercel\
**Deployment status:** Working

## 9. Project Outcome

The EverRest project has reached a working, integrated state. The main
modules have been implemented and tested, including authentication,
cemetery and plot management, map navigation, deceased records, digital
memorial pages, QR-code access, and premium multimedia functionality.

The application uses Supabase for authentication, database services, and
storage, while the frontend is built with React and deployed through
Vercel.

The project is ready for demonstration and academic review. Screenshots
and other visual evidence can be added to this journal as needed.

## 10. Screenshots and Evidence

Add screenshots in the relevant places below. The journal text is
already prepared; screenshots can be added later.

1.  **Landing page** -- Add screenshot here.
2.  **Login and registration** -- Add screenshot here.
3.  **Administrator dashboard** -- Add screenshot here.
4.  **Cemetery management** -- Add screenshot here.
5.  **Cemetery map** -- Add screenshot here.
6.  **Plot details** -- Add screenshot here.
7.  **Deceased record management** -- Add screenshot here.
8.  **Digital memorial page** -- Add screenshot here.
9.  **QR-code generation or scanning** -- Add screenshot here.
10. **Premium multimedia interface** -- Add screenshot here.
11. **Supabase database or storage evidence** -- Add screenshot here.
    Hide credentials and private information.
12. **GitHub repository** -- Add screenshot here.
13. **Deployed website in Vercel** -- Add screenshot here.
14. **Application displayed on a phone or different screen size** -- Add
    screenshot here.

## 11. Future Improvements

The current project is working as expected. The following items are
possible future enhancements and are not required to describe the
current completed implementation:

-   Add further usability improvements based on user feedback.
-   Expand reporting and analytics for cemetery administrators.
-   Improve map tools and location features.
-   Add additional memorial customization options.
-   Extend automated testing coverage.
-   Add further documentation based on academic review.

------------------------------------------------------------------------

**Final Project Status: COMPLETED**

EverRest has been developed, integrated, tested, and deployed as a
working web application. Screenshots and demonstration evidence may be
added to this development journal whenever required.
