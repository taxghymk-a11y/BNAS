// BNAS Private Limited Standalone Server Bundle (Node 18+)

// server.ts
import express from "express";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { WebSocketServer, WebSocket } from "ws";

// src/utils/seedData.ts
var IMG_HOARDING = "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg";
var IMG_UNIPOLE = "/src/assets/images/unipole_highway_assam_1794554810064.jpg";
var IMG_ROOFTOP = "/src/assets/images/rooftop_billboard_commercial_1794554809501.jpg";
function createInitialDatabase() {
  const now = "2026-11-12T09:30:00.000Z";
  return {
    masters: {
      clients: [
        {
          id: "cli-1",
          category: "Direct Client",
          name: "Bharti Airtel Assam Circle",
          address: "G.S. Road, Christian Basti, Guwahati-781005",
          contactNo: "9864011223",
          gstNo: "18AAACB2894G1Z9",
          openingBalanceAsOn010426: 145e3
        },
        {
          id: "cli-2",
          category: "Govt / PSU",
          name: "State Bank of India \u2014 LHO Guwahati",
          address: "Dispur, G.S. Road, Guwahati-781006",
          contactNo: "9435044512",
          gstNo: "18AAACS8577K1ZQ",
          openingBalanceAsOn010426: 82e3
        },
        {
          id: "cli-3",
          category: "Agency",
          name: "Kinetic Worldwide India Pvt Ltd",
          address: "Salt Lake Sector V, Kolkata-700091",
          contactNo: "9830077890",
          gstNo: "19AAACK4512R1Z2",
          openingBalanceAsOn010426: 21e4
        },
        {
          id: "cli-4",
          category: "Local Agency",
          name: "Brahmaputra Media Associates",
          address: "Zoo Road Tiniali, Guwahati-781024",
          contactNo: "9864199087",
          gstNo: "18AABFB7812M1Z4",
          openingBalanceAsOn010426: 48e3
        },
        {
          id: "cli-5",
          category: "Direct Client",
          name: "Reliance Jio Infocomm NE",
          address: "Six Mile, Khanapara, Guwahati-781022",
          contactNo: "7002155643",
          gstNo: "18AABCR1718E1Z8",
          openingBalanceAsOn010426: 0
        }
      ],
      campaigns: [
        {
          id: "cmp-1",
          name: "Airtel 5G Plus Guwahati Expansion",
          clientId: "cli-1",
          clientName: "Bharti Airtel Assam Circle",
          startDate: "2026-10-15",
          endDate: "2026-12-15",
          notes: "Prime G.S. Road & Airport corridor saturation"
        },
        {
          id: "cmp-2",
          name: "SBI Home Loan Festive Drive",
          clientId: "cli-2",
          clientName: "State Bank of India \u2014 LHO Guwahati",
          startDate: "2026-11-01",
          endDate: "2026-12-31",
          notes: "Upper Assam & Guwahati unipole clusters"
        },
        {
          id: "cmp-3",
          name: "Jio True 5G Youth Pack Q4",
          clientId: "cli-5",
          clientName: "Reliance Jio Infocomm NE",
          startDate: "2026-11-05",
          endDate: "2027-01-04",
          notes: "Rooftop high-impact junctions across Lower & Central Assam"
        }
      ],
      revenueHeads: [
        "1. Display",
        "2. Flex Printing",
        "3. Flex Mounting",
        "4. Other Job"
      ],
      ownerships: ["BNAS", "BEST", "HIRED"],
      hiredAgencies: [
        "Northeast Station Media Partners",
        "Khasi Hills Outdoor Media"
      ],
      hiredAgencyRecords: [
        {
          id: "hag-1",
          name: "Northeast Station Media Partners",
          contactNo: "9864077812",
          gstNo: "18AABCN4412K1Z3",
          address: "Paltan Bazar, Guwahati-781008"
        },
        {
          id: "hag-2",
          name: "Khasi Hills Outdoor Media",
          contactNo: "9436155490",
          gstNo: "17AAACK8192P1Z8",
          address: "Police Bazar, Shillong-793001"
        }
      ],
      inactiveReasons: [
        "Municipal / GMC Removal Notice",
        "Structural Damage / Unsafe",
        "Landlord Agreement Expired",
        "Road Widening / Govt Project",
        "Electricity / Illumination Fault",
        "Temporarily Dismantled"
      ],
      landlords: [
        {
          id: "lnd-1",
          name: "Kamakhya Prasad Guha & Sons",
          officeFileNo: "LND-FILE-0014",
          contactNo: "9864023411",
          email: "kpguha.estates@gmail.com",
          address: "Ulubari, G.S. Road, Guwahati"
        },
        {
          id: "lnd-2",
          name: "Assam Commercial Properties Trust",
          officeFileNo: "LND-FILE-0018",
          contactNo: "9435198200",
          email: "acpt.guwahati@yahoo.com",
          address: "Paltan Bazar, Guwahati"
        },
        {
          id: "lnd-3",
          name: "Dibrugarh Plaza Co-Op Society",
          officeFileNo: "LND-FILE-0021",
          contactNo: "9435033901",
          email: "dibplaza@gmail.com",
          address: "Thana Chariali, Dibrugarh"
        },
        {
          id: "lnd-4",
          name: "Silchar Central Complex Management",
          officeFileNo: "LND-FILE-0025",
          contactNo: "9435177210",
          address: "Club Road, Silchar"
        }
      ],
      states: ["Assam", "Nagaland", "Tripura", "Meghalaya"],
      zonesByState: {
        Assam: [
          "Guwahati",
          "Upper Assam",
          "Lower Assam",
          "Central Assam",
          "Barak Valley",
          "North Bank"
        ],
        Nagaland: ["Dimapur", "Kohima"],
        Tripura: ["Agartala", "Udaipur"],
        Meghalaya: ["Shillong", "Tura"]
      },
      mediaTypes: ["Hoarding", "Unipole", "Wallwrap", "Kiosk"],
      expenseHeads: [
        "Transportation / Courier",
        "Photo Monitoring",
        "Jungle / Tree Cutting",
        "Cleaning & Others",
        "GMC Tax",
        "Other Tax"
      ],
      voucherExpenseHeads: [
        "Office & Printing Stationery",
        "Staff Tea & Refreshments",
        "Local Conveyance & Fuel",
        "Tour & Travel Advance",
        "Site Illumination & Electrical",
        "Site Labour & Petty Mounting",
        "Courier & Freight",
        "Vehicle Maintenance & Toll",
        "Miscellaneous Petty Expense"
      ],
      poPurposes: [
        "New Hoarding Installation",
        "Repair & Maintenance",
        "Flex Remove",
        "Flex Remounting",
        "Flex Refitting",
        "Others Job",
        "Office Material Purchase / Others"
      ],
      workers: [
        {
          id: "wrk-1",
          name: "Raju Bora Mounting Team",
          mobileNo: "9864411209",
          address: "Bhangagarh, Guwahati-781005",
          panNo: "ABCPB4412K",
          gstNo: "18ABCPB4412K1Z3"
        },
        {
          id: "wrk-2",
          name: "Nagen Das Flex & Rigging Works",
          mobileNo: "9435722891",
          address: "AT Road, Jorhat-785001",
          panNo: "AFCPD8821L",
          gstNo: "18AFCPD8821L1Z8"
        },
        {
          id: "wrk-3",
          name: "Barak Valley Outdoor Crew",
          mobileNo: "9854033198",
          address: "Tarapur, Silchar-788003",
          panNo: "AMLPK9012M",
          gstNo: "N/A"
        }
      ],
      users: [
        {
          id: "usr-1",
          userId: "admin@bnas.in",
          name: "Rajesh Sharma (Director)",
          email: "admin@bnas.in",
          department: "Management",
          role: "Super Admin",
          emailVerified: true,
          createdAt: now
        },
        {
          id: "usr-2",
          userId: "marketing@bnas.in",
          name: "Ananya Baruah",
          email: "marketing@bnas.in",
          department: "Marketing",
          role: "Department Lead",
          emailVerified: true,
          createdAt: now
        },
        {
          id: "usr-3",
          userId: "ops@bnas.in",
          name: "Dipankar Kalita",
          email: "ops@bnas.in",
          department: "Operations",
          role: "Department Lead",
          emailVerified: true,
          createdAt: now
        },
        {
          id: "usr-4",
          userId: "finance@bnas.in",
          name: "Pranjal Agarwalla",
          email: "finance@bnas.in",
          department: "Finance",
          role: "Department Lead",
          emailVerified: true,
          createdAt: now
        }
      ]
    },
    inventory: [
      {
        id: "site-1",
        code: "BNAS-GHY-001",
        location: "Ulubari Flyover Approach, G.S. Road",
        facingDirection: "Facing Paltan Bazar Traffic",
        state: "Assam",
        zone: "Guwahati",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Booked",
        widthFt: 40,
        heightFt: 20,
        totalSqFt: 800,
        position: "Rooftop",
        ownership: "BNAS",
        lat: 26.1748,
        lng: 91.7512,
        landlordId: "lnd-1",
        landlordName: "Kamakhya Prasad Guha & Sons",
        photos: {
          gpsShortView: IMG_HOARDING,
          gpsLongView: IMG_ROOFTOP,
          normalShortView: IMG_HOARDING,
          normalLongView: IMG_ROOFTOP,
          paperDatedPhoto: IMG_HOARDING
        },
        defaultRatePerSqFt: 95,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-2",
        code: "BNAS-GHY-002",
        location: "Bhangagarh Junction, G.S. Road",
        facingDirection: "Facing Khanapara Incoming",
        state: "Assam",
        zone: "Guwahati",
        mediaType: "Unipole",
        type: "Backlit",
        status: "Booked",
        widthFt: 30,
        heightFt: 15,
        totalSqFt: 450,
        position: "Ground",
        ownership: "BNAS",
        lat: 26.1642,
        lng: 91.7689,
        landlordId: "lnd-2",
        landlordName: "Assam Commercial Properties Trust",
        photos: {
          gpsShortView: IMG_UNIPOLE,
          gpsLongView: IMG_UNIPOLE,
          normalShortView: IMG_UNIPOLE,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_UNIPOLE
        },
        defaultRatePerSqFt: 110,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-3",
        code: "BEST-GHY-003",
        location: "Ganeshguri Flyover Crossing, Dispur",
        facingDirection: "Facing Six Mile / Secretariat",
        state: "Assam",
        zone: "Guwahati",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Booked",
        widthFt: 40,
        heightFt: 20,
        totalSqFt: 800,
        position: "Rooftop",
        ownership: "BEST",
        lat: 26.1511,
        lng: 91.7878,
        landlordId: "lnd-1",
        landlordName: "Kamakhya Prasad Guha & Sons",
        photos: {
          gpsShortView: IMG_ROOFTOP,
          gpsLongView: IMG_ROOFTOP,
          normalShortView: IMG_HOARDING,
          normalLongView: IMG_ROOFTOP,
          paperDatedPhoto: IMG_ROOFTOP
        },
        defaultRatePerSqFt: 105,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-4",
        code: "BNAS-GHY-004",
        location: "Khanapara Rotary NH-27",
        facingDirection: "Facing Jorabat / Shillong Exit",
        state: "Assam",
        zone: "Guwahati",
        mediaType: "Unipole",
        type: "Backlit",
        status: "Available",
        widthFt: 40,
        heightFt: 20,
        totalSqFt: 800,
        position: "Ground",
        ownership: "BNAS",
        lat: 26.1219,
        lng: 91.8224,
        landlordId: "lnd-2",
        landlordName: "Assam Commercial Properties Trust",
        photos: {
          gpsShortView: IMG_UNIPOLE,
          gpsLongView: IMG_HOARDING,
          normalShortView: IMG_UNIPOLE,
          normalLongView: IMG_UNIPOLE,
          paperDatedPhoto: IMG_UNIPOLE
        },
        defaultRatePerSqFt: 115,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-5",
        code: "BEST-GHY-005",
        location: "Jalukbari Circle, Airport Road",
        facingDirection: "Facing LGBI Airport Traffic",
        state: "Assam",
        zone: "Guwahati",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Available",
        widthFt: 35,
        heightFt: 20,
        totalSqFt: 700,
        position: "Ground",
        ownership: "BEST",
        lat: 26.1558,
        lng: 91.6634,
        landlordId: "lnd-2",
        landlordName: "Assam Commercial Properties Trust",
        photos: {
          gpsShortView: IMG_HOARDING,
          gpsLongView: IMG_HOARDING,
          normalShortView: IMG_HOARDING,
          normalLongView: IMG_UNIPOLE,
          paperDatedPhoto: IMG_HOARDING
        },
        defaultRatePerSqFt: 90,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-6",
        code: "BNAS-UPA-006",
        location: "Thana Chariali Main Market, Dibrugarh",
        facingDirection: "Facing AT Road Eastbound",
        state: "Assam",
        zone: "Upper Assam",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Booked",
        widthFt: 30,
        heightFt: 20,
        totalSqFt: 600,
        position: "Rooftop",
        ownership: "BNAS",
        lat: 27.4728,
        lng: 94.912,
        landlordId: "lnd-3",
        landlordName: "Dibrugarh Plaza Co-Op Society",
        photos: {
          gpsShortView: IMG_ROOFTOP,
          gpsLongView: IMG_HOARDING,
          normalShortView: IMG_ROOFTOP,
          normalLongView: IMG_ROOFTOP,
          paperDatedPhoto: IMG_ROOFTOP
        },
        defaultRatePerSqFt: 85,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-7",
        code: "BEST-UPA-007",
        location: "Gar-Ali Bus Terminus, Jorhat",
        facingDirection: "Facing KB Road Junction",
        state: "Assam",
        zone: "Upper Assam",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Available",
        widthFt: 30,
        heightFt: 15,
        totalSqFt: 450,
        position: "Rooftop",
        ownership: "BEST",
        lat: 26.7509,
        lng: 94.2037,
        landlordId: "lnd-3",
        landlordName: "Dibrugarh Plaza Co-Op Society",
        photos: {
          gpsShortView: IMG_HOARDING,
          gpsLongView: IMG_ROOFTOP,
          normalShortView: IMG_HOARDING,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_HOARDING
        },
        defaultRatePerSqFt: 80,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-8",
        code: "BNAS-LWA-008",
        location: "Bongaigaon Chapaguri Crossing",
        facingDirection: "Facing NH-31 Highway",
        state: "Assam",
        zone: "Lower Assam",
        mediaType: "Unipole",
        type: "Non-Lit",
        status: "Booked",
        widthFt: 25,
        heightFt: 15,
        totalSqFt: 375,
        position: "Ground",
        ownership: "BNAS",
        lat: 26.4765,
        lng: 90.5582,
        landlordId: "lnd-2",
        landlordName: "Assam Commercial Properties Trust",
        photos: {
          gpsShortView: IMG_UNIPOLE,
          gpsLongView: IMG_UNIPOLE,
          normalShortView: IMG_UNIPOLE,
          normalLongView: IMG_UNIPOLE,
          paperDatedPhoto: IMG_UNIPOLE
        },
        defaultRatePerSqFt: 72,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-9",
        code: "BNAS-CNA-009",
        location: "Haiborgaon Clock Tower, Nagaon",
        facingDirection: "Facing Guwahati-Jorhat Highway",
        state: "Assam",
        zone: "Central Assam",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Available",
        widthFt: 40,
        heightFt: 20,
        totalSqFt: 800,
        position: "Rooftop",
        ownership: "BNAS",
        lat: 26.348,
        lng: 92.684,
        landlordId: "lnd-1",
        landlordName: "Kamakhya Prasad Guha & Sons",
        photos: {
          gpsShortView: IMG_ROOFTOP,
          gpsLongView: IMG_ROOFTOP,
          normalShortView: IMG_ROOFTOP,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_ROOFTOP
        },
        defaultRatePerSqFt: 78,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-10",
        code: "BEST-BRK-010",
        location: "Capital Point, Club Road, Silchar",
        facingDirection: "Facing Rangirkhari Traffic",
        state: "Assam",
        zone: "Barak Valley",
        mediaType: "Hoarding",
        type: "Backlit",
        status: "Booked",
        widthFt: 30,
        heightFt: 20,
        totalSqFt: 600,
        position: "Rooftop",
        ownership: "BEST",
        lat: 24.8333,
        lng: 92.7789,
        landlordId: "lnd-4",
        landlordName: "Silchar Central Complex Management",
        photos: {
          gpsShortView: IMG_ROOFTOP,
          gpsLongView: IMG_HOARDING,
          normalShortView: IMG_ROOFTOP,
          normalLongView: IMG_ROOFTOP,
          paperDatedPhoto: IMG_ROOFTOP
        },
        defaultRatePerSqFt: 82,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-11",
        code: "BNAS-NBK-011",
        location: "Mission Chariali Junction, Tezpur",
        facingDirection: "Facing NH-15 Biswanath Approach",
        state: "Assam",
        zone: "North Bank",
        mediaType: "Unipole",
        type: "Frontlit",
        status: "Available",
        widthFt: 30,
        heightFt: 15,
        totalSqFt: 450,
        position: "Ground",
        ownership: "BNAS",
        lat: 26.6528,
        lng: 92.7926,
        landlordId: "lnd-1",
        landlordName: "Kamakhya Prasad Guha & Sons",
        photos: {
          gpsShortView: IMG_UNIPOLE,
          gpsLongView: IMG_UNIPOLE,
          normalShortView: IMG_UNIPOLE,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_UNIPOLE
        },
        defaultRatePerSqFt: 75,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-12",
        code: "HIRE-GHY-012",
        location: "Paltan Bazar Railway Station Frontage",
        facingDirection: "Facing Station Exit Gate",
        state: "Assam",
        zone: "Guwahati",
        mediaType: "Wallwrap",
        type: "Frontlit",
        status: "Booked",
        widthFt: 25,
        heightFt: 20,
        totalSqFt: 500,
        position: "Ground",
        ownership: "HIRED",
        lat: 26.1816,
        lng: 91.7517,
        landlordId: null,
        landlordName: "N/A",
        hiredAgencyName: "Northeast Station Media Partners",
        photos: {
          gpsShortView: IMG_HOARDING,
          gpsLongView: IMG_HOARDING,
          normalShortView: IMG_HOARDING,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_HOARDING
        },
        defaultRatePerSqFt: 98,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-13",
        code: "HIRE-SHL-013",
        location: "Police Bazar Khyndailad Circle, Shillong",
        facingDirection: "Facing GS Road Entry",
        state: "Meghalaya",
        zone: "Shillong",
        mediaType: "Hoarding",
        type: "Backlit",
        status: "Available",
        widthFt: 20,
        heightFt: 15,
        totalSqFt: 300,
        position: "Rooftop",
        ownership: "HIRED",
        lat: 25.5764,
        lng: 91.8832,
        landlordId: null,
        landlordName: "N/A",
        hiredAgencyName: "Khasi Hills Outdoor Media",
        photos: {
          gpsShortView: IMG_ROOFTOP,
          gpsLongView: IMG_ROOFTOP,
          normalShortView: IMG_ROOFTOP,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_ROOFTOP
        },
        defaultRatePerSqFt: 115,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-14",
        code: "BNAS-DMP-014",
        location: "City Tower Junction, Dimapur",
        facingDirection: "Facing Railway Approach Road",
        state: "Nagaland",
        zone: "Dimapur",
        mediaType: "Hoarding",
        type: "Frontlit",
        status: "Available",
        widthFt: 30,
        heightFt: 20,
        totalSqFt: 600,
        position: "Rooftop",
        ownership: "BNAS",
        lat: 25.9091,
        lng: 93.7266,
        landlordId: "lnd-2",
        landlordName: "Assam Commercial Properties Trust",
        photos: {
          gpsShortView: IMG_HOARDING,
          gpsLongView: IMG_ROOFTOP,
          normalShortView: IMG_HOARDING,
          normalLongView: IMG_ROOFTOP,
          paperDatedPhoto: IMG_HOARDING
        },
        defaultRatePerSqFt: 88,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "site-15",
        code: "BEST-AGT-015",
        location: "Paradise Chowmuhani, Agartala",
        facingDirection: "Facing Post Office Chowmuhani",
        state: "Tripura",
        zone: "Agartala",
        mediaType: "Kiosk",
        type: "Backlit",
        status: "Available",
        widthFt: 20,
        heightFt: 10,
        totalSqFt: 200,
        position: "Ground",
        ownership: "BEST",
        lat: 23.8315,
        lng: 91.2868,
        landlordId: "lnd-4",
        landlordName: "Silchar Central Complex Management",
        photos: {
          gpsShortView: IMG_UNIPOLE,
          gpsLongView: IMG_HOARDING,
          normalShortView: IMG_UNIPOLE,
          normalLongView: IMG_HOARDING,
          paperDatedPhoto: IMG_UNIPOLE
        },
        defaultRatePerSqFt: 92,
        createdAt: now,
        updatedAt: now
      }
    ],
    bookings: [
      {
        id: "bkg-1",
        bookingNo: "BNAS-BK-2026-101",
        sourceType: "Booking",
        clientId: "cli-1",
        clientName: "Bharti Airtel Assam Circle",
        campaignId: "cmp-1",
        campaignName: "Airtel 5G Plus Guwahati Expansion",
        lineItems: [
          {
            id: "li-1",
            siteId: "site-1",
            siteCode: "BNAS-GHY-001",
            siteLocation: "Ulubari Flyover Approach, G.S. Road",
            revenueHead: "1. Display",
            periodFrom: "2026-10-15",
            periodTo: "2026-12-14",
            totalSqFt: 800,
            rate: 95,
            rateBasis: "Monthly (30 Days)",
            monthlyRate30Days: 76e3,
            daysOfBooking: 61,
            isManualAmount: false,
            amount: 154533,
            mountingStatus: "Completed"
          },
          {
            id: "li-2",
            siteId: "site-1",
            siteCode: "BNAS-GHY-001",
            siteLocation: "Ulubari Flyover Approach, G.S. Road",
            revenueHead: "2. Flex Printing",
            periodFrom: "",
            periodTo: "",
            totalSqFt: 800,
            rate: 12,
            rateBasis: "Per Sq Ft",
            monthlyRate30Days: 0,
            daysOfBooking: 0,
            isManualAmount: false,
            amount: 9600,
            mountingStatus: "Completed"
          },
          {
            id: "li-3",
            siteId: "site-1",
            siteCode: "BNAS-GHY-001",
            siteLocation: "Ulubari Flyover Approach, G.S. Road",
            revenueHead: "3. Flex Mounting",
            periodFrom: "",
            periodTo: "",
            totalSqFt: 800,
            rate: 5,
            rateBasis: "Per Sq Ft",
            monthlyRate30Days: 0,
            daysOfBooking: 0,
            isManualAmount: false,
            amount: 4e3,
            mountingReassignRemarks: "Priority illuminated check at 7 PM",
            mountingStatus: "Completed"
          }
        ],
        applyGst18: true,
        subtotal: 168133,
        gstAmount: 30264,
        totalAmount: 198397,
        status: "Sent to Execution",
        billingMode: "PO by Client",
        attachedDetailsName: "Airtel_PO_GHY_4412.pdf",
        billingAdviceNotes: "Bill monthly in two 30-day cycles against PO #AIR-9981",
        billingStatus: "Billed",
        remarks: "Approved by Circle Marketing Head",
        createdAt: "2026-10-12T11:00:00.000Z",
        createdBy: "Ananya Baruah"
      },
      {
        id: "bkg-2",
        bookingNo: "BNAS-BK-2026-102",
        sourceType: "Booking",
        clientId: "cli-2",
        clientName: "State Bank of India \u2014 LHO Guwahati",
        campaignId: "cmp-2",
        campaignName: "SBI Home Loan Festive Drive",
        lineItems: [
          {
            id: "li-4",
            siteId: "site-2",
            siteCode: "BNAS-GHY-002",
            siteLocation: "Bhangagarh Junction, G.S. Road",
            revenueHead: "1. Display",
            periodFrom: "2026-11-01",
            periodTo: "2026-12-30",
            totalSqFt: 450,
            rate: 110,
            rateBasis: "Monthly (30 Days)",
            monthlyRate30Days: 49500,
            daysOfBooking: 60,
            isManualAmount: false,
            amount: 99e3,
            mountingStatus: "Confirmed for Execution"
          },
          {
            id: "li-5",
            siteId: "site-6",
            siteCode: "BNAS-UPA-006",
            siteLocation: "Thana Chariali Main Market, Dibrugarh",
            revenueHead: "1. Display",
            periodFrom: "2026-11-01",
            periodTo: "2026-12-30",
            totalSqFt: 600,
            rate: 85,
            rateBasis: "Monthly (30 Days)",
            monthlyRate30Days: 51e3,
            daysOfBooking: 60,
            isManualAmount: false,
            amount: 102e3,
            mountingStatus: "Confirmed for Execution"
          }
        ],
        applyGst18: true,
        subtotal: 201e3,
        gstAmount: 36180,
        totalAmount: 237180,
        status: "Confirmed",
        billingMode: "Mail Confirmation",
        attachedDetailsName: "SBI_LHO_Approval_Mail.pdf",
        billingAdviceNotes: "LHO Guwahati email confirmation attached; GST bill required",
        billingStatus: "Pending Billing",
        remarks: "Ensure Assamese + English bilingual creative",
        createdAt: "2026-10-29T14:20:00.000Z",
        createdBy: "Ananya Baruah"
      },
      {
        id: "bkg-3",
        bookingNo: "BNAS-PR-2026-201",
        sourceType: "Proposal",
        clientId: "cli-5",
        clientName: "Reliance Jio Infocomm NE",
        campaignId: "cmp-3",
        campaignName: "Jio True 5G Youth Pack Q4",
        lineItems: [
          {
            id: "li-6",
            siteId: "site-3",
            siteCode: "BEST-GHY-003",
            siteLocation: "Ganeshguri Flyover Crossing, Dispur",
            revenueHead: "1. Display",
            periodFrom: "2026-11-05",
            periodTo: "2027-01-03",
            totalSqFt: 800,
            rate: 105,
            rateBasis: "Monthly (30 Days)",
            monthlyRate30Days: 84e3,
            daysOfBooking: 60,
            isManualAmount: false,
            amount: 168e3,
            mountingStatus: "Confirmed for Execution"
          },
          {
            id: "li-7",
            siteId: "site-12",
            siteCode: "HIRE-GHY-012",
            siteLocation: "Paltan Bazar Railway Station Frontage",
            revenueHead: "1. Display",
            periodFrom: "2026-11-05",
            periodTo: "2027-01-03",
            totalSqFt: 500,
            rate: 98,
            rateBasis: "Monthly (30 Days)",
            monthlyRate30Days: 49e3,
            daysOfBooking: 60,
            isManualAmount: false,
            amount: 98e3,
            mountingStatus: "Pending"
          }
        ],
        applyGst18: true,
        subtotal: 266e3,
        gstAmount: 47880,
        totalAmount: 313880,
        status: "Confirmed",
        billingMode: "PO by Client",
        billingAdviceNotes: "Awaiting final PO PDF upload from Jio NE procurement",
        billingStatus: "Pending Billing",
        remarks: "Client proposal confirmed and forwarded to Operations",
        createdAt: "2026-11-03T10:15:00.000Z",
        createdBy: "Ananya Baruah"
      }
    ],
    pptProposals: [
      {
        id: "ppt-1",
        title: "Guwahati Prime Corridor OOH Deck \u2014 Q4 2026",
        clientName: "Kinetic Worldwide India Pvt Ltd",
        items: [
          {
            siteId: "site-4",
            siteCode: "BNAS-GHY-004",
            location: "Khanapara Rotary NH-27",
            dimensions: "40ft \xD7 20ft",
            totalSqFt: 800,
            primaryPhotoKey: "gpsLongView",
            secondaryPhotoKey: "normalShortView"
          },
          {
            siteId: "site-5",
            siteCode: "BEST-GHY-005",
            location: "Jalukbari Circle, Airport Road",
            dimensions: "35ft \xD7 20ft",
            totalSqFt: 700,
            primaryPhotoKey: "gpsShortView",
            secondaryPhotoKey: "normalLongView"
          }
        ],
        createdAt: "2026-11-10T16:00:00.000Z",
        createdBy: "Ananya Baruah"
      }
    ],
    purchaseOrders: [
      {
        id: "po-1",
        poNumber: "BNAS-PO-2026-041",
        department: "Marketing",
        poCategory: "Hired Inventory",
        vendorOrWorkerName: "Northeast Station Media Partners",
        siteId: "site-12",
        siteCode: "HIRE-GHY-012",
        campaignName: "Jio True 5G Youth Pack Q4",
        periodFrom: "2026-11-05",
        periodTo: "2027-01-03",
        totalSqFt: 500,
        rate: 68,
        amount: 68e3,
        description: "2 months hired frontage site lease for Jio True 5G",
        createdAt: "2026-11-04T11:30:00.000Z",
        createdBy: "Ananya Baruah"
      },
      {
        id: "po-2",
        poNumber: "BNAS-PO-2026-042",
        department: "Marketing",
        poCategory: "Flex Printing",
        vendorOrWorkerName: "Assam Digital Graphics, Ulubari",
        siteId: "site-2",
        siteCode: "BNAS-GHY-002",
        campaignName: "SBI Home Loan Festive Drive",
        totalSqFt: 450,
        rate: 11,
        amount: 4950,
        description: "Star backlit flex print 450 sq.ft. for Bhangagarh Unipole",
        createdAt: "2026-11-02T09:45:00.000Z",
        createdBy: "Ananya Baruah"
      },
      {
        id: "po-3",
        poNumber: "BNAS/OPDIRECT/2026/001",
        documentType: "Work Order",
        department: "Operations",
        poCategory: "Repair & Maintenance",
        workOrderStatus: "In-Progress",
        vendorOrWorkerName: "Kamrup Steel Fabricators",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        amount: 14500,
        description: "Floodlight LED arm replacement & angle truss welding",
        createdAt: "2026-11-08T15:10:00.000Z",
        createdBy: "Dipankar Kalita"
      }
    ],
    mountingJobs: [
      {
        id: "job-1",
        bookingId: "bkg-1",
        bookingNo: "BNAS-BK-2026-101",
        lineItemId: "li-1",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        siteLocation: "Ulubari Flyover Approach, G.S. Road",
        clientName: "Bharti Airtel Assam Circle",
        campaignName: "Airtel 5G Plus Guwahati Expansion",
        totalSqFt: 800,
        mountingBranch: "Sent to Guwahati HO FOR MOUNTING",
        branchAssignedBy: "Dipankar Kalita",
        branchAssignedAt: "2026-11-11T09:00:00.000Z",
        marketingRemarks: "Priority illuminated check at 7 PM",
        workerId: "wrk-1",
        workerName: "Raju Bora Mounting Team",
        ratePerSqFt: 4.5,
        jobAmount: 3600,
        poNumber: "BNAS-MNT-2026-011",
        status: "Mounted",
        scheduledDate: "2026-11-12",
        flexReceivedDate: "2026-11-11",
        flexReceivedTime: "10:30",
        flexReceivedStatus: "Dispatched to Site",
        flexReceiptId: "flx-1",
        flexReceiptNo: "BNAS-FLX-2026-001",
        flexMovedToJobAt: "2026-11-11T10:30:00.000Z",
        flexDespatchDate: "2026-11-12",
        flexDespatchTime: "15:15",
        updatedAt: now
      },
      {
        id: "job-2",
        bookingId: "bkg-2",
        bookingNo: "BNAS-BK-2026-102",
        lineItemId: "li-4",
        siteId: "site-2",
        siteCode: "BNAS-GHY-002",
        siteLocation: "Bhangagarh Junction, G.S. Road",
        clientName: "State Bank of India \u2014 LHO Guwahati",
        campaignName: "SBI Home Loan Festive Drive",
        totalSqFt: 450,
        mountingBranch: "Sent to Guwahati HO FOR MOUNTING",
        branchAssignedBy: "Dipankar Kalita",
        branchAssignedAt: "2026-11-11T10:00:00.000Z",
        marketingRemarks: "Night mounting only after 10 PM due to GS Road traffic",
        workerId: "wrk-1",
        workerName: "Raju Bora Mounting Team",
        ratePerSqFt: 5,
        jobAmount: 2250,
        poNumber: "BNAS-MNT-2026-012",
        status: "Worker Assigned",
        scheduledDate: "2026-11-12",
        flexReceivedDate: "2026-11-12",
        flexReceivedTime: "11:15",
        flexReceivedStatus: "Flex Received",
        flexReceiptId: "flx-2",
        flexReceiptNo: "BNAS-FLX-2026-002",
        flexMovedToJobAt: "2026-11-12T11:15:00.000Z",
        updatedAt: now
      },
      {
        id: "job-3",
        bookingId: "bkg-3",
        bookingNo: "BNAS-PR-2026-201",
        lineItemId: "li-6",
        siteId: "site-3",
        siteCode: "BEST-GHY-003",
        siteLocation: "Ganeshguri Flyover Crossing, Dispur",
        clientName: "Reliance Jio Infocomm NE",
        campaignName: "Jio True 5G Youth Pack Q4",
        totalSqFt: 800,
        marketingRemarks: "Check tension springs on rooftop truss",
        status: "Queued for Execution",
        scheduledDate: "2026-11-12",
        flexReceivedStatus: "Pending Print",
        updatedAt: now
      }
    ],
    flexReceipts: [
      {
        id: "flx-1",
        receiptNo: "BNAS-FLX-2026-001",
        receivedDate: "2026-11-11",
        receivedTime: "10:30",
        bookingId: "bkg-1",
        bookingNo: "BNAS-BK-2026-101",
        lineItemId: "li-1",
        mountingJobId: "job-1",
        movedToMountingJob: true,
        movedToMountingJobAt: "2026-11-11T10:30:00.000Z",
        movedToMountingJobBy: "Dipankar Kalita",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        siteLocation: "Ulubari Flyover Approach, G.S. Road",
        clientName: "Bharti Airtel Assam Circle",
        campaignName: "Airtel 5G Plus Guwahati Expansion",
        totalSqFt: 800,
        printerOrSource: "Assam Digital Graphics, Ulubari",
        rollsOrQty: 1,
        condition: "Good / Ready",
        receiptRemarks: "Star backlit flex checked and packed for night mounting",
        receivedBy: "Dipankar Kalita",
        despatchStatus: "Dispatched to Worker",
        despatchDate: "2026-11-12",
        despatchTime: "15:15",
        workerId: "wrk-1",
        workerName: "Raju Bora Mounting Team",
        despatchRemarks: "Handed over at Guwahati store with tension ropes",
        dispatchedBy: "Dipankar Kalita",
        createdAt: "2026-11-11T10:30:00.000Z",
        updatedAt: now
      },
      {
        id: "flx-2",
        receiptNo: "BNAS-FLX-2026-002",
        receivedDate: "2026-11-12",
        receivedTime: "11:15",
        bookingId: "bkg-2",
        bookingNo: "BNAS-BK-2026-102",
        lineItemId: "li-4",
        mountingJobId: "job-2",
        movedToMountingJob: true,
        movedToMountingJobAt: "2026-11-12T11:15:00.000Z",
        movedToMountingJobBy: "Dipankar Kalita",
        siteId: "site-2",
        siteCode: "BNAS-GHY-002",
        siteLocation: "Bhangagarh Junction, G.S. Road",
        clientName: "State Bank of India \u2014 LHO Guwahati",
        campaignName: "SBI Home Loan Festive Drive",
        totalSqFt: 450,
        printerOrSource: "Assam Digital Graphics, Ulubari",
        rollsOrQty: 1,
        condition: "Good / Ready",
        receiptRemarks: "Received against PO #BNAS-PO-2026-042; ready for dispatch",
        receivedBy: "Dipankar Kalita",
        despatchStatus: "Received (In Store)",
        createdAt: "2026-11-12T11:15:00.000Z",
        updatedAt: now
      }
    ],
    expenses: [
      {
        id: "exp-1",
        department: "Operations",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        siteLocation: "Ulubari Flyover Approach, G.S. Road",
        expenseHead: "Jungle / Tree Cutting",
        amount: 3200,
        expenseDate: "2026-10-20",
        remarks: "Branch trimming for clear G.S. Road sightline",
        createdAt: "2026-10-20T12:00:00.000Z",
        createdBy: "Dipankar Kalita"
      },
      {
        id: "exp-2",
        department: "Operations",
        siteId: "site-2",
        siteCode: "BNAS-GHY-002",
        siteLocation: "Bhangagarh Junction, G.S. Road",
        expenseHead: "Transportation / Courier",
        amount: 1400,
        expenseDate: "2026-11-01",
        remarks: "Flex dispatch from Ulubari hub to Bhangagarh",
        createdAt: "2026-11-01T10:30:00.000Z",
        createdBy: "Dipankar Kalita"
      },
      {
        id: "exp-3",
        department: "Finance",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        siteLocation: "Ulubari Flyover Approach, G.S. Road",
        expenseHead: "GMC Tax",
        amount: 18500,
        expenseDate: "2026-10-05",
        remarks: "Guwahati Municipal Corporation Q3 hoarding tax",
        createdAt: "2026-10-05T11:00:00.000Z",
        createdBy: "Pranjal Agarwalla"
      },
      {
        id: "exp-4",
        department: "Finance",
        siteId: "site-3",
        siteCode: "BEST-GHY-003",
        siteLocation: "Ganeshguri Flyover Crossing, Dispur",
        expenseHead: "GMC Tax",
        amount: 18500,
        expenseDate: "2026-10-05",
        remarks: "GMC Q3 municipal advertisement fee",
        createdAt: "2026-10-05T11:15:00.000Z",
        createdBy: "Pranjal Agarwalla"
      }
    ],
    actualBillings: [
      {
        id: "bill-1",
        billNo: "BNAS/26-27/0118",
        billDate: "2026-11-01",
        bookingId: "bkg-1",
        bookingNo: "BNAS-BK-2026-101",
        clientId: "cli-1",
        clientName: "Bharti Airtel Assam Circle",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        periodFrom: "2026-10-15",
        periodTo: "2026-11-14",
        baseAmount: 89600,
        gstAmount: 16128,
        totalBillAmount: 105728,
        createdAt: "2026-11-01T16:45:00.000Z"
      },
      {
        id: "bill-2",
        billNo: "BNAS/26-27/0122",
        billDate: "2026-11-08",
        bookingId: "bkg-2",
        bookingNo: "BNAS-BK-2026-102",
        clientId: "cli-2",
        clientName: "State Bank of India \u2014 LHO Guwahati",
        siteId: "site-2",
        siteCode: "BNAS-GHY-002",
        periodFrom: "2026-11-01",
        periodTo: "2026-11-30",
        baseAmount: 49500,
        gstAmount: 8910,
        totalBillAmount: 58410,
        createdAt: "2026-11-08T13:10:00.000Z"
      }
    ],
    billingDespatches: [
      {
        id: "bdsp-1",
        despatchRefNo: "BNAS-BDR-2026-001",
        billId: "bill-1",
        billNo: "BNAS/26-27/0118",
        billDate: "2026-11-01",
        bookingId: "bkg-1",
        bookingNo: "BNAS-BK-2026-101",
        clientId: "cli-1",
        clientName: "Bharti Airtel Assam Circle",
        amount: 105728,
        modeOfDespatch: "BOTH SCAN & COURIER",
        deliveryDate: "2026-11-03",
        dateReceivedByClient: "2026-11-06",
        acknowledgementNo: "DTDC-GHY-8841209",
        acknowledgementDate: "2026-11-03",
        remarks: "Scanned copy emailed to Airtel accounts; hard copy sent via DTDC courier",
        isFrozen: true,
        frozenBy: "Ananya Baruah",
        frozenAt: "2026-11-06T15:10:00.000Z",
        createdBy: "Ananya Baruah",
        createdAt: "2026-11-03T11:20:00.000Z",
        updatedAt: "2026-11-06T15:10:00.000Z"
      }
    ],
    landlordAgreements: [
      {
        id: "agr-1",
        landlordId: "lnd-1",
        landlordName: "Kamakhya Prasad Guha & Sons",
        siteIds: ["site-1", "site-3"],
        siteCodes: ["BNAS-GHY-001", "BEST-GHY-003"],
        zone: "Guwahati",
        fileNo: "LND-FILE-0014",
        periodFrom: "2026-01-01",
        periodTo: "2026-12-31",
        agreementAmount: 36e4,
        monthlyAmount: 3e4,
        paidUptoDate: "2026-10-31",
        importantNotes: "TDS 10% u/s 194I applicable; cheque/NEFT by 5th of every month.",
        bankAccountName: "Kamakhya Prasad Guha",
        bankName: "State Bank of India, Ulubari",
        accountNumber: "30891244510",
        ifscCode: "SBIN0004412",
        upiId: "kpguha@sbi",
        proofFileName: "Cancelled_Cheque_KPG.pdf",
        isLocked: true,
        status: "Active",
        createdAt: "2026-01-05T10:00:00.000Z"
      },
      {
        id: "agr-2",
        landlordId: "lnd-3",
        landlordName: "Dibrugarh Plaza Co-Op Society",
        siteIds: ["site-6", "site-7"],
        siteCodes: ["BNAS-UPA-006", "BEST-UPA-007"],
        zone: "Upper Assam",
        fileNo: "LND-FILE-0021",
        periodFrom: "2025-10-01",
        periodTo: "2026-09-30",
        agreementAmount: 216e3,
        monthlyAmount: 18e3,
        paidUptoDate: "2026-08-31",
        importantNotes: "Expired on 30-09-2026; society requested 5% escalation on renewal.",
        bankAccountName: "Dibrugarh Plaza Co-Op Society",
        bankName: "HDFC Bank, Dibrugarh",
        accountNumber: "50200044198211",
        ifscCode: "HDFC0001192",
        upiId: "dibplaza@hdfcbank",
        proofFileName: "Passbook_Dibrugarh_Plaza.pdf",
        isLocked: true,
        status: "Expired",
        createdAt: "2025-10-02T10:00:00.000Z"
      }
    ],
    landlordPayments: [
      {
        id: "lpay-1",
        receiptNo: "BNAS-LR-2026-088",
        agreementId: "agr-1",
        landlordName: "Kamakhya Prasad Guha & Sons",
        siteCode: "BNAS-GHY-001, BEST-GHY-003",
        zone: "Guwahati",
        fileNo: "LND-FILE-0014",
        paymentDate: "2026-10-31",
        periodFrom: "2026-10-01",
        periodTo: "2026-10-31",
        periodCovered: "01-10-2026 to 31-10-2026",
        amountPaid: 3e4,
        paymentMode: "NEFT",
        referenceNo: "SBIN2630491128",
        remarks: "Monthly rooftop hoarding site settled"
      }
    ],
    campaignPhotos: [
      {
        id: "cph-1",
        bookingId: "bkg-1",
        bookingNo: "BNAS-BK-2026-101",
        siteId: "site-1",
        siteCode: "BNAS-GHY-001",
        campaignName: "Airtel 5G Plus Guwahati Expansion",
        stage: "First Mounting",
        gpsShortView: IMG_HOARDING,
        gpsLongView: IMG_ROOFTOP,
        paperDatedShortView: IMG_HOARDING,
        paperDatedLongView: IMG_ROOFTOP,
        viewAppsPhoto: IMG_HOARDING,
        highResShortView: IMG_HOARDING,
        highResLongView: IMG_ROOFTOP,
        mountingDate: "2026-10-16",
        photoDates: {
          gpsShortView: "2026-10-16",
          gpsLongView: "2026-10-16",
          paperDatedShortView: "2026-10-16",
          paperDatedLongView: "2026-10-16",
          viewAppsPhoto: "2026-10-16",
          highResShortView: "2026-10-16",
          highResLongView: "2026-10-16"
        },
        uploadedAt: "2026-10-16T11:45:00.000Z",
        uploadedBy: "Dipankar Kalita"
      }
    ],
    companyDocuments: [
      {
        id: "doc-1",
        companyName: "BNAS PRIVATE LIMITED",
        documentName: "GST Registration Certificate (18AACCB2457P1ZA)",
        validityDate: "2028-03-31",
        fileName: "BNAS_GST_Certificate_18AACCB2457P1ZA.txt",
        fileDataUrl: "data:text/plain;charset=utf-8,BNAS%20PRIVATE%20LIMITED%20-%20GSTIN%2018AACCB2457P1ZA%20-%20Verified%20Certificate",
        confirmed: true,
        uploadedAt: "2026-04-01T10:00:00.000Z"
      },
      {
        id: "doc-2",
        companyName: "BNAS PRIVATE LIMITED",
        documentName: "Corporate PAN Card (AACCB2457P)",
        validityDate: "2099-12-31",
        fileName: "BNAS_Corporate_PAN_AACCB2457P.txt",
        fileDataUrl: "data:text/plain;charset=utf-8,BNAS%20PRIVATE%20LIMITED%20-%20PAN%20AACCB2457P",
        confirmed: true,
        uploadedAt: "2026-04-01T10:05:00.000Z"
      },
      {
        id: "doc-3",
        companyName: "BNAS PRIVATE LIMITED",
        documentName: "GMC Outdoor Advertising Trade License 2026-27",
        validityDate: "2027-03-31",
        fileName: "BNAS_GMC_License_2026_27.txt",
        fileDataUrl: "data:text/plain;charset=utf-8,BNAS%20PRIVATE%20LIMITED%20-%20GMC%20Trade%20License%202026-27",
        confirmed: true,
        uploadedAt: "2026-04-10T11:00:00.000Z"
      }
    ],
    moneyReceipts: [
      {
        id: "mr-1",
        receiptNo: "BNAS-MR-2026-051",
        receiptDate: "2026-11-05",
        clientId: "cli-1",
        clientName: "Bharti Airtel Assam Circle",
        billId: "bill-1",
        billNo: "BNAS/26-27/0118",
        amountReceived: 103936,
        tdsAndDeduction: 1792,
        paymentMode: "NEFT",
        referenceNo: "UTIB2630988741",
        remarks: "Payment against Oct-Nov cycle net of 2% TDS u/s 194C",
        createdAt: "2026-11-05T15:00:00.000Z"
      }
    ],
    clientAdjustments: [],
    tasks: [
      {
        id: "tsk-dir-1",
        title: "Review ICICI & SBI OD Bank Balance Reconciliation (AS ON 07.12.2026)",
        department: "Finance",
        assigneeName: "Pranjal Agarwalla",
        priority: "High",
        status: "Review",
        dueDate: "2026-12-09",
        reminderTime: "11:00",
        directorFocus: true,
        category: "Finance",
        assignedBy: "Managing Director",
        latestUpdate: "Bank Balance Report AS ON 07.12.2026 submitted with \u20B910.32L un-cleared issued cheques.",
        updatedBy: "Pranjal Agarwalla",
        subtasks: [
          { id: "st-dir-1a", text: "Verify ICICI OD limit adjustment (\u20B919,50,000)", done: true },
          { id: "st-dir-1b", text: "Clear \u20B99,00,000 New Hoarding Erection Expn cheque schedule", done: false },
          { id: "st-dir-1c", text: "Sign off SBI OD headroom for Q4 landlord disbursements", done: false }
        ],
        updates: [
          {
            id: "tu-dir-1",
            status: "Review",
            note: "Bank Balance Report AS ON 07.12.2026 submitted with \u20B910.32L un-cleared issued cheques.",
            updatedBy: "Pranjal Agarwalla",
            department: "Finance",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-dir-2",
        title: "Approve Q4 Assam & Meghalaya Prime Hoarding Renewal Budget",
        department: "Management",
        assigneeName: "Managing Director",
        priority: "High",
        status: "In Progress",
        dueDate: "2026-12-09",
        reminderTime: "15:30",
        directorFocus: true,
        category: "Strategic",
        assignedBy: "Managing Director",
        latestUpdate: "Guwahati Zone-A & Shillong renewal escalation sheets compiled for final sign-off.",
        updatedBy: "Managing Director",
        subtasks: [
          { id: "st-dir-2a", text: "Compare landlord rent escalation vs last 12 months billing yield", done: true },
          { id: "st-dir-2b", text: "Finalize hire-vs-own decision on 4 Silchar bypass sites", done: false }
        ],
        updates: [
          {
            id: "tu-dir-2",
            status: "In Progress",
            note: "Guwahati Zone-A & Shillong renewal escalation sheets compiled for final sign-off.",
            updatedBy: "Managing Director",
            department: "Management",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-dir-3",
        title: "Close Annual Key-Account Retainer & Rate Card \u2014 Northeast Telecom Campaign",
        department: "Marketing",
        assigneeName: "Ananya Baruah",
        priority: "High",
        status: "To Do",
        dueDate: "2026-12-10",
        reminderTime: "12:30",
        directorFocus: true,
        category: "Client",
        linkedSiteCode: "BNAS-GHY-001",
        assignedBy: "Managing Director",
        latestUpdate: "Client requested revised commercial proposal covering 14 prime Guwahati & Upper Assam hoardings.",
        updatedBy: "Ananya Baruah",
        subtasks: [
          { id: "st-dir-3a", text: "Lock minimum floor rate on GS Road & Beltola unipoles", done: true },
          { id: "st-dir-3b", text: "Approve 45-day credit terms with Finance desk", done: false },
          { id: "st-dir-3c", text: "Attend director-level negotiation call", done: false }
        ],
        updates: [
          {
            id: "tu-dir-3",
            status: "To Do",
            note: "Client requested revised commercial proposal covering 14 prime Guwahati & Upper Assam hoardings.",
            updatedBy: "Ananya Baruah",
            department: "Marketing",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-1",
        title: "Assign night rigging crew for SBI Bhangagarh Unipole",
        department: "Operations",
        assigneeName: "Dipankar Kalita",
        priority: "High",
        status: "In Progress",
        dueDate: "2026-11-12",
        linkedSiteCode: "BNAS-GHY-002",
        linkedBookingNo: "BNAS-BK-2026-102",
        category: "Operations",
        assignedBy: "Rajeev Sharma",
        latestUpdate: "Night rigging team confirmed; crane & scaffold booked for 10 PM.",
        updatedBy: "Dipankar Kalita",
        updates: [
          {
            id: "tu-seed-1",
            status: "In Progress",
            note: "Night rigging team confirmed; crane & scaffold booked for 10 PM.",
            updatedBy: "Dipankar Kalita",
            department: "Operations",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-2",
        title: "Collect signed PO PDF from Jio NE for Ganeshguri & Paltan Bazar",
        department: "Marketing",
        assigneeName: "Ananya Baruah",
        priority: "High",
        status: "To Do",
        dueDate: "2026-11-13",
        linkedSiteCode: "BEST-GHY-003",
        linkedBookingNo: "BNAS-PR-2026-201",
        assignedBy: "Rajeev Sharma",
        latestUpdate: "Follow-up email sent to Jio NE procurement; awaiting counter-signed copy.",
        updatedBy: "Ananya Baruah",
        updates: [
          {
            id: "tu-seed-2",
            status: "To Do",
            note: "Follow-up email sent to Jio NE procurement; awaiting counter-signed copy.",
            updatedBy: "Ananya Baruah",
            department: "Marketing",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-3",
        title: "Renew expired Dibrugarh Plaza landlord agreement (LND-FILE-0021)",
        department: "Operations",
        assigneeName: "Dipankar Kalita",
        priority: "Medium",
        status: "Review",
        dueDate: "2026-11-14",
        linkedSiteCode: "BNAS-UPA-006",
        assignedBy: "Rajeev Sharma",
        latestUpdate: "Revised rental terms drafted and sent to landlord for signature.",
        updatedBy: "Dipankar Kalita",
        updates: [
          {
            id: "tu-seed-3",
            status: "Review",
            note: "Revised rental terms drafted and sent to landlord for signature.",
            updatedBy: "Dipankar Kalita",
            department: "Operations",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-4",
        title: "Reconcile GMC Q3 Tax receipts & update Airtel outstanding ledger",
        department: "Finance",
        assigneeName: "Pranjal Agarwalla",
        priority: "Medium",
        status: "Done",
        dueDate: "2026-11-11",
        linkedSiteCode: "BNAS-GHY-001",
        assignedBy: "Rajeev Sharma",
        latestUpdate: "GMC Q3 receipts reconciled and Airtel ledger updated.",
        updatedBy: "Pranjal Agarwalla",
        updates: [
          {
            id: "tu-seed-4",
            status: "Done",
            note: "GMC Q3 receipts reconciled and Airtel ledger updated.",
            updatedBy: "Pranjal Agarwalla",
            department: "Finance",
            createdAt: now
          }
        ],
        updatedAt: now
      },
      {
        id: "tsk-5",
        title: "Verify November field crew attendance & finalize overtime sheet",
        department: "HR",
        assigneeName: "Ritu Moni Das",
        priority: "Medium",
        status: "In Progress",
        dueDate: "2026-11-15",
        assignedBy: "Rajeev Sharma",
        latestUpdate: "Guwahati & Silchar branch attendance compiled; awaiting Tripura log.",
        updatedBy: "Ritu Moni Das",
        updates: [
          {
            id: "tu-seed-5",
            status: "In Progress",
            note: "Guwahati & Silchar branch attendance compiled; awaiting Tripura log.",
            updatedBy: "Ritu Moni Das",
            department: "HR",
            createdAt: now
          }
        ],
        updatedAt: now
      }
    ],
    comments: [
      {
        id: "cmt-1",
        authorName: "Ananya Baruah",
        authorDepartment: "Marketing",
        message: "SBI LHO email confirmation uploaded for Bhangagarh & Dibrugarh. @Operations please schedule night mounting.",
        tag: "BNAS-BK-2026-102",
        createdAt: "2026-11-12T08:40:00.000Z"
      },
      {
        id: "cmt-2",
        authorName: "Dipankar Kalita",
        authorDepartment: "Operations",
        message: "Flex received at Ulubari hub for BNAS-GHY-002. Raju Bora team assigned for tonight 10:30 PM.",
        tag: "BNAS-GHY-002",
        createdAt: "2026-11-12T09:15:00.000Z"
      }
    ],
    hrEmployees: [
      {
        id: "emp-1",
        empCode: "BNAS-EMP-001",
        name: "Rajesh Sharma",
        designation: "Managing Director",
        department: "Management",
        phone: "9864011001",
        email: "admin@bnas.in",
        joiningDate: "2018-04-01",
        employmentType: "Full-Time",
        workLocation: "Guwahati HQ (Ulubari)",
        monthlySalary: 145e3,
        status: "Active",
        bankAccountNo: "SBI-3091882101",
        panNo: "ABJPS4412K",
        aadharNo: "4821 9034 1120",
        emergencyContact: "9864011099"
      },
      {
        id: "emp-2",
        empCode: "BNAS-EMP-002",
        name: "Ananya Baruah",
        designation: "Marketing & Sales Lead",
        department: "Marketing",
        phone: "9864022310",
        email: "marketing@bnas.in",
        joiningDate: "2020-07-15",
        employmentType: "Full-Time",
        workLocation: "Guwahati HQ (Ulubari)",
        monthlySalary: 68e3,
        status: "Active",
        bankAccountNo: "HDFC-5010029182",
        panNo: "BEAPB8129M",
        aadharNo: "6392 4418 7754",
        emergencyContact: "9435022311"
      },
      {
        id: "emp-3",
        empCode: "BNAS-EMP-003",
        name: "Dipankar Kalita",
        designation: "Operations & Mounting Head",
        department: "Operations",
        phone: "9864033421",
        email: "ops@bnas.in",
        joiningDate: "2019-11-04",
        employmentType: "Full-Time",
        workLocation: "Guwahati HQ (Ulubari)",
        monthlySalary: 62e3,
        status: "Active",
        bankAccountNo: "SBI-2094418273",
        panNo: "AFKPK7192L",
        aadharNo: "7714 5502 3891",
        emergencyContact: "9864033490"
      },
      {
        id: "emp-4",
        empCode: "BNAS-EMP-004",
        name: "Pranjal Agarwalla",
        designation: "Finance & Accounts Lead",
        department: "Finance",
        phone: "9864044532",
        email: "finance@bnas.in",
        joiningDate: "2021-02-01",
        employmentType: "Full-Time",
        workLocation: "Guwahati HQ (Ulubari)",
        monthlySalary: 65e3,
        status: "Active",
        bankAccountNo: "ICICI-0412015541",
        panNo: "AJHPA6621R",
        aadharNo: "5190 8823 6412",
        emergencyContact: "9435144500"
      },
      {
        id: "emp-5",
        empCode: "BNAS-EMP-005",
        name: "Bikash Choudhury",
        designation: "HR & Admin Coordinator",
        department: "HR",
        phone: "9864055643",
        email: "hr@bnas.in",
        joiningDate: "2023-05-10",
        employmentType: "Full-Time",
        workLocation: "Guwahati HQ (Ulubari)",
        monthlySalary: 42e3,
        status: "Active",
        bankAccountNo: "AXIS-9210100488",
        panNo: "BMNPC3104N",
        aadharNo: "3481 7209 5518",
        emergencyContact: "9854055611"
      },
      {
        id: "emp-6",
        empCode: "BNAS-EMP-006",
        name: "Hrishikesh Nath",
        designation: "Field Site Inspector",
        department: "Operations",
        phone: "9435766754",
        email: "hrishikesh@bnas.in",
        joiningDate: "2022-09-01",
        employmentType: "Field Contract",
        workLocation: "Jorhat & Upper Assam",
        monthlySalary: 34e3,
        status: "Active",
        bankAccountNo: "SBI-3301994821",
        panNo: "CPKPN5512D",
        aadharNo: "8924 3105 4490",
        emergencyContact: "9435766700"
      },
      {
        id: "emp-7",
        empCode: "BNAS-EMP-007",
        name: "Mousumi Devi",
        designation: "Client Servicing Executive",
        department: "Marketing",
        phone: "9854077865",
        email: "mousumi@bnas.in",
        joiningDate: "2024-03-18",
        employmentType: "Full-Time",
        workLocation: "Guwahati HQ (Ulubari)",
        monthlySalary: 32e3,
        status: "On Leave",
        bankAccountNo: "HDFC-5010077214",
        panNo: "DWRPD9201Q",
        aadharNo: "9104 6628 1735",
        emergencyContact: "9854077801"
      }
    ],
    hrAttendance: [
      {
        id: "att-1",
        employeeId: "emp-1",
        empCode: "BNAS-EMP-001",
        employeeName: "Rajesh Sharma",
        department: "Management",
        date: "2026-11-14",
        status: "Present",
        checkInTime: "09:45",
        checkOutTime: "18:30",
        remarks: "Guwahati HQ",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      },
      {
        id: "att-2",
        employeeId: "emp-2",
        empCode: "BNAS-EMP-002",
        employeeName: "Ananya Baruah",
        department: "Marketing",
        date: "2026-11-14",
        status: "Present",
        checkInTime: "09:55",
        checkOutTime: "18:20",
        remarks: "Client proposal review",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      },
      {
        id: "att-3",
        employeeId: "emp-3",
        empCode: "BNAS-EMP-003",
        employeeName: "Dipankar Kalita",
        department: "Operations",
        date: "2026-11-14",
        status: "On Field Duty",
        checkInTime: "08:40",
        remarks: "Bhangagarh & Ulubari site inspection",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      },
      {
        id: "att-4",
        employeeId: "emp-4",
        empCode: "BNAS-EMP-004",
        employeeName: "Pranjal Agarwalla",
        department: "Finance",
        date: "2026-11-14",
        status: "Present",
        checkInTime: "10:00",
        remarks: "GST reconciliation",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      },
      {
        id: "att-5",
        employeeId: "emp-5",
        empCode: "BNAS-EMP-005",
        employeeName: "Bikash Choudhury",
        department: "HR",
        date: "2026-11-14",
        status: "Present",
        checkInTime: "09:30",
        remarks: "HR Desk",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      },
      {
        id: "att-6",
        employeeId: "emp-6",
        empCode: "BNAS-EMP-006",
        employeeName: "Hrishikesh Nath",
        department: "Operations",
        date: "2026-11-14",
        status: "On Field Duty",
        checkInTime: "08:15",
        remarks: "Jorhat hoarding GPS photo capture",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      },
      {
        id: "att-7",
        employeeId: "emp-7",
        empCode: "BNAS-EMP-007",
        employeeName: "Mousumi Devi",
        department: "Marketing",
        date: "2026-11-14",
        status: "Leave",
        remarks: "Approved Casual Leave",
        markedBy: "Bikash Choudhury",
        updatedAt: now
      }
    ],
    hrLeaves: [
      {
        id: "lve-1",
        employeeId: "emp-7",
        empCode: "BNAS-EMP-007",
        employeeName: "Mousumi Devi",
        department: "Marketing",
        leaveType: "Casual Leave",
        fromDate: "2026-11-14",
        toDate: "2026-11-15",
        days: 2,
        reason: "Family function at Tezpur",
        status: "Approved",
        reviewedBy: "Rajesh Sharma (Director)",
        reviewedDate: "2026-11-12",
        createdAt: "2026-11-12T10:15:00.000Z"
      },
      {
        id: "lve-2",
        employeeId: "emp-6",
        empCode: "BNAS-EMP-006",
        employeeName: "Hrishikesh Nath",
        department: "Operations",
        leaveType: "Field Duty Off",
        fromDate: "2026-11-18",
        toDate: "2026-11-19",
        days: 2,
        reason: "Comp-off after continuous Upper Assam night mounting",
        status: "Pending",
        createdAt: "2026-11-13T15:20:00.000Z"
      }
    ],
    hrPayrolls: [
      {
        id: "pay-1",
        payrollNo: "BNAS-PAY-202611-001",
        month: "2026-11",
        employeeId: "emp-1",
        empCode: "BNAS-EMP-001",
        employeeName: "Rajesh Sharma",
        department: "Management",
        designation: "Managing Director",
        workingDays: 26,
        presentDays: 26,
        grossSalary: 145e3,
        allowances: 0,
        deductions: 14500,
        netPayable: 130500,
        paymentStatus: "Pending",
        generatedBy: "Bikash Choudhury",
        createdAt: now
      },
      {
        id: "pay-2",
        payrollNo: "BNAS-PAY-202611-002",
        month: "2026-11",
        employeeId: "emp-2",
        empCode: "BNAS-EMP-002",
        employeeName: "Ananya Baruah",
        department: "Marketing",
        designation: "Marketing & Sales Lead",
        workingDays: 26,
        presentDays: 26,
        grossSalary: 68e3,
        allowances: 4500,
        deductions: 3400,
        netPayable: 69100,
        paymentStatus: "Pending",
        generatedBy: "Bikash Choudhury",
        createdAt: now
      },
      {
        id: "pay-3",
        payrollNo: "BNAS-PAY-202611-003",
        month: "2026-11",
        employeeId: "emp-3",
        empCode: "BNAS-EMP-003",
        employeeName: "Dipankar Kalita",
        department: "Operations",
        designation: "Operations & Mounting Head",
        workingDays: 26,
        presentDays: 26,
        grossSalary: 62e3,
        allowances: 6e3,
        deductions: 2800,
        netPayable: 65200,
        paymentStatus: "Paid",
        paidDate: "2026-11-12",
        paymentMode: "NEFT",
        referenceNo: "UTR-BNAS-992104",
        generatedBy: "Bikash Choudhury",
        createdAt: now
      },
      {
        id: "pay-4",
        payrollNo: "BNAS-PAY-202611-004",
        month: "2026-11",
        employeeId: "emp-4",
        empCode: "BNAS-EMP-004",
        employeeName: "Pranjal Agarwalla",
        department: "Finance",
        designation: "Finance & Accounts Lead",
        workingDays: 26,
        presentDays: 26,
        grossSalary: 65e3,
        allowances: 2e3,
        deductions: 3200,
        netPayable: 63800,
        paymentStatus: "Pending",
        generatedBy: "Bikash Choudhury",
        createdAt: now
      }
    ],
    employeeVouchers: [
      {
        id: "vch-1",
        voucherNo: "BNAS/BANK/2026/001",
        voucherDate: "2026-11-12",
        voucherType: "Journal Voucher (Advance / Imprest)",
        expenseHead: "Tour & Travel Advance",
        employeeId: "emp-6",
        empCode: "BNAS-EMP-006",
        employeeName: "Hrishikesh Nath",
        department: "Operations",
        designation: "Field Site Inspector",
        payeeName: "Hrishikesh Nath",
        paymentMode: "Bank",
        bankMode: "NEFT",
        bankRefNo: "NEFT-882410",
        bankRefDate: "2026-11-12",
        costCenterOrSite: "BNAS-UPA-006",
        lineItems: [
          {
            id: "vli-1",
            particulars: "Guwahati to Jorhat Intercity Train & Cab Transfer",
            billRefNo: "PNR-882410",
            amount: 1450
          },
          {
            id: "vli-2",
            particulars: "Lodging (2 Nights) at Hotel Prism, Jorhat",
            billRefNo: "INV-JRT-412",
            amount: 3200
          },
          {
            id: "vli-3",
            particulars: "Daily Field Allowance & Site Labour Coordination",
            billRefNo: "CASH-119",
            amount: 1250
          }
        ],
        totalAmount: 5900,
        narration: "Settlement against Upper Assam hoarding structural & lighting audit.",
        status: "Approved",
        approvedBy: "Pranjal Agarwalla",
        approvedDate: "2026-11-13",
        createdBy: "Hrishikesh Nath",
        createdAt: now
      },
      {
        id: "vch-2",
        voucherNo: "BNAS/CASH/2026/001",
        voucherDate: "2026-11-14",
        voucherType: "Petty Cash Voucher",
        expenseHead: "Site Illumination & Electrical",
        employeeId: "emp-3",
        empCode: "BNAS-EMP-003",
        employeeName: "Dipankar Kalita",
        department: "Operations",
        designation: "Operations & Mounting Head",
        payeeName: "Dipankar Kalita",
        paymentMode: "Cash",
        costCenterOrSite: "BNAS-GHY-002",
        lineItems: [
          {
            id: "vli-4",
            particulars: "Emergency 50W LED Floodlight Choke & Cable Connectors",
            billRefNo: "ELC-992",
            amount: 1850
          },
          {
            id: "vli-5",
            particulars: "Flex Roll Loading & Midnight Mounting Tea/Refreshments",
            billRefNo: "PC-204",
            amount: 650
          }
        ],
        totalAmount: 2500,
        narration: "Urgent night illumination maintenance at Bhangagarh Junction.",
        status: "Paid",
        approvedBy: "Rajesh Sharma",
        approvedDate: "2026-11-14",
        createdBy: "Dipankar Kalita",
        createdAt: now
      }
    ],
    tourReports: [
      {
        id: "tr-1",
        reportNo: "BNAS-TR-2026-001",
        employeeId: "emp-6",
        empCode: "BNAS-EMP-006",
        employeeName: "Hrishikesh Nath",
        department: "Operations",
        designation: "Field Site Inspector",
        tourTitle: "Upper Assam Hoarding Inspection & Landlord Renewal",
        destination: "Guwahati -> Jorhat -> Dibrugarh",
        fromDate: "2026-11-09",
        fromTime: "06:30",
        toDate: "2026-11-11",
        toTime: "21:15",
        travelMode: "Train",
        sitesVisited: ["BNAS-UPA-006", "BNAS-DMP-014"],
        clientsMet: "Assam Commercial Properties Trust, Local Electrician Team",
        findingsSummary: "Verified flex tensioning and night illumination at Thana Chariali Main Market (BNAS-UPA-006). Replaced 2 faulty timers and captured fresh GPS photos.",
        actionItems: "Schedule landlord hoarding site agreement renewal paperwork with Finance by Nov 25.",
        travelFare: 1450,
        lodgingExpense: 3200,
        foodDailyAllowance: 1050,
        localConveyance: 680,
        otherExpense: 220,
        totalExpense: 6600,
        advanceTaken: 5e3,
        netBalance: 1600,
        status: "Approved",
        reviewedBy: "Dipankar Kalita",
        reviewedDate: "2026-11-12",
        createdBy: "Hrishikesh Nath",
        createdAt: now
      }
    ],
    employeeBudgets: [
      {
        id: "bgt-1",
        budgetNo: "BNAS-BGT-2026-001",
        title: "Q4 Guwahati Corridor Illumination & Truss Maintenance Budget",
        category: "Operations & Maintenance",
        fiscalPeriod: "2026-11",
        employeeId: "emp-3",
        empCode: "BNAS-EMP-003",
        employeeName: "Dipankar Kalita",
        department: "Operations",
        lineItems: [
          {
            id: "bli-1",
            head: "Electrical & LED",
            particulars: "100W Floodlight Fixtures & Waterproof Junction Boxes",
            qty: 12,
            unitRate: 1850,
            estimatedAmount: 22200,
            actualAmount: 18400,
            remarks: "Installed at Ulubari & Bhangagarh"
          },
          {
            id: "bli-2",
            head: "Structural Welding",
            particulars: "MS Angle Truss Tightening & Rust Primer Coating",
            qty: 5,
            unitRate: 3500,
            estimatedAmount: 17500,
            actualAmount: 14500,
            remarks: "Completed on 4 sites"
          },
          {
            id: "bli-3",
            head: "Site Inspection Travel",
            particulars: "Field Team Night Audit Conveyance",
            qty: 10,
            unitRate: 450,
            estimatedAmount: 4500,
            actualAmount: 3200,
            remarks: "Under budget"
          }
        ],
        totalEstimated: 44200,
        totalActual: 36100,
        notes: "Covers priority arterial G.S. Road hoardings prior to winter festive campaigns.",
        status: "Approved",
        approvedBy: "Rajesh Sharma",
        approvedDate: "2026-11-04",
        createdBy: "Dipankar Kalita",
        createdAt: now,
        updatedAt: now
      },
      {
        id: "bgt-2",
        budgetNo: "BNAS-BGT-2026-002",
        title: "November Client Servicing & Agency Pitch Deck Meetings",
        category: "Marketing & Client Hosting",
        fiscalPeriod: "2026-11",
        employeeId: "emp-2",
        empCode: "BNAS-EMP-002",
        employeeName: "Ananya Baruah",
        department: "Marketing",
        lineItems: [
          {
            id: "bli-4",
            head: "Client Print Collateral",
            particulars: "High-Res Site Map Booklets & Proposal Folders",
            qty: 25,
            unitRate: 240,
            estimatedAmount: 6e3,
            actualAmount: 4800
          },
          {
            id: "bli-5",
            head: "Local Travel & Meetings",
            particulars: "Agency Visit Cab & Refreshments (Guwahati & Dispur)",
            qty: 8,
            unitRate: 800,
            estimatedAmount: 6400,
            actualAmount: 2900
          }
        ],
        totalEstimated: 12400,
        totalActual: 7700,
        notes: "For SBI LHO, Jio NE, and Kinetic agency Q4 renewals.",
        status: "Submitted",
        createdBy: "Ananya Baruah",
        createdAt: now,
        updatedAt: now
      }
    ],
    dailyConveyances: [
      {
        id: "cnv-1",
        entryNo: "BNAS-CNV-2026-001",
        date: "2026-11-14",
        employeeId: "emp-3",
        empCode: "BNAS-EMP-003",
        employeeName: "Dipankar Kalita",
        department: "Operations",
        travelMode: "Two-Wheeler",
        fromLocation: "Ulubari HQ",
        toLocation: "Khanapara Rotary & Ganeshguri",
        siteOrClientVisited: "BNAS-GHY-004 / BEST-GHY-003",
        purpose: "Flex delivery inspection and night lighting check",
        distanceKm: 28,
        ratePerKm: 5,
        amount: 140,
        status: "Approved",
        approvedBy: "Pranjal Agarwalla",
        approvedDate: "2026-11-14",
        createdBy: "Dipankar Kalita",
        createdAt: now
      },
      {
        id: "cnv-2",
        entryNo: "BNAS-CNV-2026-002",
        date: "2026-11-15",
        employeeId: "emp-2",
        empCode: "BNAS-EMP-002",
        employeeName: "Ananya Baruah",
        department: "Marketing",
        travelMode: "Cab / Taxi",
        fromLocation: "Ulubari HQ",
        toLocation: "SBI LHO Dispur & Bharti Airtel Six Mile",
        siteOrClientVisited: "State Bank of India \u2014 LHO Guwahati",
        purpose: "PO collection & Festive Drive billing advice handover",
        distanceKm: 19,
        ratePerKm: 0,
        amount: 420,
        billRefNo: "CAB-7712",
        status: "Pending",
        createdBy: "Ananya Baruah",
        createdAt: now
      }
    ],
    hrDutyTrips: [
      {
        id: "trip-live-1",
        tripNo: "BNAS-TRK-2026-003",
        date: "2026-11-25",
        employeeId: "emp-6",
        empCode: "BNAS-EMP-006",
        employeeName: "Hrishikesh Nath",
        department: "Operations",
        dutyPurpose: "Hoarding structural inspection & illumination verification",
        destinationSummary: "Ulubari HQ -> Bhangagarh -> Ganeshguri -> Six Mile",
        vehicleMode: "Two-Wheeler",
        fuelRatePerKm: 5,
        status: "On Duty (Live)",
        consentGrantedAt: "2026-11-25T09:15:00.000Z",
        startedAt: "2026-11-25T09:15:00.000Z",
        lastPingAt: "2026-11-25T11:42:00.000Z",
        waypoints: [
          {
            id: "wp-3-1",
            lat: 26.1708,
            lng: 91.7619,
            timestamp: "2026-11-25T09:15:00.000Z",
            accuracyM: 12,
            speedKmh: 0,
            label: "Ulubari HQ (Departure)",
            source: "Browser GPS"
          },
          {
            id: "wp-3-2",
            lat: 26.1684,
            lng: 91.7736,
            timestamp: "2026-11-25T09:42:00.000Z",
            accuracyM: 15,
            speedKmh: 24,
            label: "Bhangagarh Flyover Site",
            source: "Site Geotag"
          },
          {
            id: "wp-3-3",
            lat: 26.1518,
            lng: 91.7896,
            timestamp: "2026-11-25T10:35:00.000Z",
            accuracyM: 10,
            speedKmh: 18,
            label: "Ganeshguri Junction",
            source: "Site Geotag"
          },
          {
            id: "wp-3-4",
            lat: 26.1359,
            lng: 91.8054,
            timestamp: "2026-11-25T11:42:00.000Z",
            accuracyM: 11,
            speedKmh: 22,
            label: "Six Mile GS Road (Live)",
            source: "Browser GPS"
          }
        ],
        gpsDistanceKm: 5.99,
        claimedDistanceKm: 0,
        claimedAmount: 0,
        gpsEligibleAmount: 30,
        auditStatus: "Pending Audit",
        createdBy: "Hrishikesh Nath",
        updatedAt: now
      },
      {
        id: "trip-2",
        tripNo: "BNAS-TRK-2026-002",
        date: "2026-11-15",
        employeeId: "emp-2",
        empCode: "BNAS-EMP-002",
        employeeName: "Ananya Baruah",
        department: "Marketing",
        dutyPurpose: "PO collection & Festive Drive billing advice handover",
        destinationSummary: "Ulubari HQ -> SBI LHO Dispur -> Six Mile -> Ulubari HQ",
        vehicleMode: "Cab / Auto",
        fuelRatePerKm: 18,
        status: "Completed",
        consentGrantedAt: "2026-11-15T10:05:00.000Z",
        startedAt: "2026-11-15T10:05:00.000Z",
        endedAt: "2026-11-15T14:20:00.000Z",
        lastPingAt: "2026-11-15T14:20:00.000Z",
        waypoints: [
          {
            id: "wp-2-1",
            lat: 26.1708,
            lng: 91.7619,
            timestamp: "2026-11-15T10:05:00.000Z",
            accuracyM: 14,
            label: "Ulubari HQ (Start)",
            source: "Browser GPS"
          },
          {
            id: "wp-2-2",
            lat: 26.1433,
            lng: 91.7898,
            timestamp: "2026-11-15T10:55:00.000Z",
            accuracyM: 12,
            label: "SBI LHO Dispur",
            source: "Browser GPS"
          },
          {
            id: "wp-2-3",
            lat: 26.1342,
            lng: 91.8075,
            timestamp: "2026-11-15T12:15:00.000Z",
            accuracyM: 16,
            label: "Bharti Airtel Six Mile",
            source: "Browser GPS"
          },
          {
            id: "wp-2-4",
            lat: 26.1708,
            lng: 91.7619,
            timestamp: "2026-11-15T14:20:00.000Z",
            accuracyM: 10,
            label: "Ulubari HQ (Return)",
            source: "Browser GPS"
          }
        ],
        gpsDistanceKm: 12.24,
        claimedDistanceKm: 19,
        claimedAmount: 420,
        gpsEligibleAmount: 220,
        linkedConveyanceId: "cnv-2",
        billRefNo: "CAB-7712",
        auditStatus: "Variance Flagged",
        auditRemarks: "Claimed 19 km exceeds GPS route (12.24 km) by +55%. Verify cab waiting charges & receipt.",
        createdBy: "Ananya Baruah",
        updatedAt: now
      },
      {
        id: "trip-1",
        tripNo: "BNAS-TRK-2026-001",
        date: "2026-11-14",
        employeeId: "emp-3",
        empCode: "BNAS-EMP-003",
        employeeName: "Dipankar Kalita",
        department: "Operations",
        dutyPurpose: "Flex delivery inspection and night lighting check",
        destinationSummary: "Ulubari HQ -> Ganeshguri -> Khanapara Rotary -> Beltola -> Ulubari HQ",
        vehicleMode: "Two-Wheeler",
        fuelRatePerKm: 5,
        status: "Completed",
        consentGrantedAt: "2026-11-14T15:10:00.000Z",
        startedAt: "2026-11-14T15:10:00.000Z",
        endedAt: "2026-11-14T19:45:00.000Z",
        lastPingAt: "2026-11-14T19:45:00.000Z",
        waypoints: [
          {
            id: "wp-1-1",
            lat: 26.1708,
            lng: 91.7619,
            timestamp: "2026-11-14T15:10:00.000Z",
            accuracyM: 11,
            label: "Ulubari HQ (Start)",
            source: "Browser GPS"
          },
          {
            id: "wp-1-2",
            lat: 26.1518,
            lng: 91.7896,
            timestamp: "2026-11-14T15:48:00.000Z",
            accuracyM: 14,
            label: "Ganeshguri Hoarding (BEST-GHY-003)",
            source: "Site Geotag"
          },
          {
            id: "wp-1-3",
            lat: 26.1211,
            lng: 91.8224,
            timestamp: "2026-11-14T16:40:00.000Z",
            accuracyM: 9,
            label: "Khanapara Rotary (BNAS-GHY-004)",
            source: "Site Geotag"
          },
          {
            id: "wp-1-4",
            lat: 26.1102,
            lng: 91.7921,
            timestamp: "2026-11-14T17:35:00.000Z",
            accuracyM: 13,
            label: "Basistha Chariali Bypass",
            source: "Browser GPS"
          },
          {
            id: "wp-1-5",
            lat: 26.1351,
            lng: 91.7448,
            timestamp: "2026-11-14T18:45:00.000Z",
            accuracyM: 12,
            label: "Lokhra / Lalganesh Stretch",
            source: "Browser GPS"
          },
          {
            id: "wp-1-6",
            lat: 26.1708,
            lng: 91.7619,
            timestamp: "2026-11-14T19:45:00.000Z",
            accuracyM: 10,
            label: "Ulubari HQ (Return)",
            source: "Browser GPS"
          }
        ],
        gpsDistanceKm: 26.82,
        claimedDistanceKm: 28,
        claimedAmount: 140,
        gpsEligibleAmount: 134,
        linkedConveyanceId: "cnv-1",
        auditStatus: "Verified & Approved",
        approvedAmount: 140,
        auditRemarks: "GPS route matches claimed distance within 4.4% road tolerance. Approved.",
        auditedBy: "Pranjal Agarwalla",
        auditedAt: "2026-11-14T20:10:00.000Z",
        createdBy: "Dipankar Kalita",
        updatedAt: now
      }
    ],
    liabilitySheets: [
      {
        id: "liab-2026-12-05",
        sheetNo: "BNAS-LIAB-2026-001",
        asOnDate: "2026-12-05",
        title: "TOTAL LIABILITIES LIST",
        status: "Submitted to Management",
        createdBy: "Accounts Desk",
        createdAt: "2026-12-05T10:00:00.000Z",
        updatedBy: "Accounts Desk",
        updatedAt: "2026-12-05T10:00:00.000Z",
        submittedToManagementAt: "2026-12-05T10:05:00.000Z",
        submittedToManagementBy: "Accounts Desk",
        items: [
          // Other Creditors
          { id: "li-01", category: "Other Creditors", partyName: "Manoj Rawniar & Associates", amountPayable: 18450, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-02", category: "Other Creditors", partyName: "Rajkumar Rawniar & Co.", amountPayable: 14e4, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-03", category: "Other Creditors", partyName: "Sumitra Travels", amountPayable: 89900, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-04", category: "Other Creditors", partyName: "SRMJ & ASSOCIATES", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          // Payable Against Materials
          { id: "li-05", category: "Payable Against Materials", partyName: "Shakti Printers", amountPayable: 110776.44, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-06", category: "Payable Against Materials", partyName: "Shyam Sundar Mukesh Kumar", amountPayable: 162711, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          // Payable Against Rent
          { id: "li-07", category: "Payable Against Rent", partyName: "Mukti Guha", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-08", category: "Payable Against Rent", partyName: "Sampa Mazumder (Agartala)", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-09", category: "Payable Against Rent", partyName: "Anjela Deb (Silchar)", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          // Worker (Jobs)
          { id: "li-10", category: "Worker (Jobs)", partyName: "Adilur Rahman", amountPayable: 22598, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-11", category: "Worker (Jobs)", partyName: "Anowar Hussain", amountPayable: 15781, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-12", category: "Worker (Jobs)", partyName: "Bipul Roy", amountPayable: 737, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-13", category: "Worker (Jobs)", partyName: "Dhananjay Biswas", amountPayable: 3312, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-14", category: "Worker (Jobs)", partyName: "Iman Ali", amountPayable: 22687.25, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-15", category: "Worker (Jobs)", partyName: "Jayanta Das", amountPayable: 628, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-16", category: "Worker (Jobs)", partyName: "Junmoni Kalita", amountPayable: 3332.75, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-17", category: "Worker (Jobs)", partyName: "M D John Ahmed", amountPayable: 8249, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-18", category: "Worker (Jobs)", partyName: "MD Raijuddin", amountPayable: 47903, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-19", category: "Worker (Jobs)", partyName: "MD Sajamal Ali", amountPayable: 5944, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-20", category: "Worker (Jobs)", partyName: "Mina Chatterjee", amountPayable: 17417, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-21", category: "Worker (Jobs)", partyName: "Nishi Kanta Ray- Non GST", amountPayable: 60284.25, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-22", category: "Worker (Jobs)", partyName: "Pradip Ray", amountPayable: 6140, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-23", category: "Worker (Jobs)", partyName: "Rakibul Islam", amountPayable: 18137, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-24", category: "Worker (Jobs)", partyName: "Rashidul Islam", amountPayable: 254, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-25", category: "Worker (Jobs)", partyName: "Sahidul Islam", amountPayable: 7350, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-26", category: "Worker (Jobs)", partyName: "Sofikul Islam", amountPayable: 852, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-27", category: "Worker (Jobs)", partyName: "Someswor Borah (Non GST)", amountPayable: 15244, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-28", category: "Worker (Jobs)", partyName: "Sophior Rahman ( NON GST )", amountPayable: 13789.75, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-29", category: "Worker (Jobs)", partyName: "Zahidul Islam", amountPayable: 220, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          // VENDORS
          { id: "li-30", category: "VENDORS", partyName: "Aask Media", amountPayable: -37884, amountApproved: null, remarks: "After Adjustment", paymentStatus: "Pending" },
          { id: "li-31", category: "VENDORS", partyName: "AM COMMUNICATION", amountPayable: 554085, amountApproved: null, remarks: "After Adjustment", paymentStatus: "Pending" },
          { id: "li-32", category: "VENDORS", partyName: "ARJUN ROY", amountPayable: 650, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-33", category: "VENDORS", partyName: "Art Centre Advertising Agency", amountPayable: 8810, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-34", category: "VENDORS", partyName: "Best Advertising Agency", amountPayable: 147716164e-2, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-35", category: "VENDORS", partyName: "BNAS Advertising Agency", amountPayable: 46986967e-1, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-36", category: "VENDORS", partyName: "Gajanan Electicals (Creditor)", amountPayable: 23745, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-37", category: "VENDORS", partyName: "GOUTAM DAS", amountPayable: 19765, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-38", category: "VENDORS", partyName: "HD ENTERPRISE", amountPayable: 3585.94, amountApproved: null, remarks: "AFTER ADJUSTMENT", paymentStatus: "Pending" },
          { id: "li-39", category: "VENDORS", partyName: "MITHUN CHAKRABORTY", amountPayable: 2960, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-40", category: "VENDORS", partyName: "M K Add Communication", amountPayable: 72191.34, amountApproved: null, remarks: "After Adjustment", paymentStatus: "Pending" },
          { id: "li-41", category: "VENDORS", partyName: "Nice Look", amountPayable: 14844, amountApproved: null, remarks: "AFTER ADJUSTMENT", paymentStatus: "Pending" },
          { id: "li-42", category: "VENDORS", partyName: "SHREE COMPUTER SYSTEMS", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-43", category: "VENDORS", partyName: "Shyamanta Kumar Khaund", amountPayable: 56430, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-44", category: "VENDORS", partyName: "S P Enterprise", amountPayable: -129784.98, amountApproved: null, remarks: "After Adjustment", paymentStatus: "Pending" },
          { id: "li-45", category: "VENDORS", partyName: "S S Battery Service", amountPayable: 2471.87, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-46", category: "VENDORS", partyName: "The Celebrity", amountPayable: 78154, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-47", category: "VENDORS", partyName: "Tulika Arts, Silchar", amountPayable: 69498, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-48", category: "VENDORS", partyName: "Ulubari Petrol Service Station", amountPayable: 40303.44, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-49", category: "VENDORS", partyName: "HOARDING ELECTRICITY", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-50", category: "VENDORS", partyName: "HOARDING SITE RENT", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-51", category: "VENDORS", partyName: "REMOUNTING & REMOVE = AIRPORT 50X25", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-52", category: "VENDORS", partyName: "OFFICE CASH", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" },
          { id: "li-53", category: "VENDORS", partyName: "STAFF CONVEYANCE = PETROL", amountPayable: 0, amountApproved: null, remarks: "", paymentStatus: "Pending" }
        ]
      }
    ],
    bankBalanceReports: [
      {
        id: "bank-2026-12-07",
        reportNo: "BNAS-BANK-2026-001",
        asOnDate: "2026-12-07",
        status: "Submitted to Management",
        financeNotes: "Bank reconciliation updated across ICICI OD, SBI CC, and SBI OD accounts as on 07.12.2026.",
        createdBy: "Accounts Desk",
        createdAt: "2026-12-07T10:30:00.000Z",
        updatedBy: "Accounts Desk",
        updatedAt: "2026-12-07T10:30:00.000Z",
        submittedToManagementBy: "Accounts Desk",
        submittedToManagementAt: "2026-12-07T10:35:00.000Z",
        accounts: [
          {
            id: "ba-icici-1",
            bankTitle: "ICICI BANK",
            accountNo: "634305004146",
            accountType: "OD",
            odDateLabel: "BANK OD",
            odParticulars: "BALANCE AFTER 50,000/- ADJUSTMENT",
            odLimitAmount: 195e4,
            odRemarks: "",
            bankParticulars: "BALANCE AS PER BANK = UTILIZE",
            bankBalanceAmount: 812913.82,
            bankRemarks: "",
            chequesIssued: [
              {
                id: "ci-1",
                date: "15-Sep-26",
                particulars: "Saraighat Ad & Publicity",
                chequeNo: "006139",
                amount: 54880,
                remarks: ""
              },
              {
                id: "ci-2",
                date: "02-Nov-26",
                particulars: "Ratul Malakar, Hajo",
                chequeNo: "006176",
                amount: 6500,
                remarks: ""
              },
              {
                id: "ci-3",
                date: "17-Oct-26",
                particulars: "NEW HOARDING ERECTION EXPN",
                chequeNo: "",
                amount: 9e5,
                remarks: "",
                highlightBlue: true
              },
              {
                id: "ci-4",
                date: "23-Nov-26",
                particulars: "T K Angami",
                chequeNo: "006188",
                amount: 43560,
                remarks: ""
              },
              {
                id: "ci-5",
                date: "03-Dec-26",
                particulars: "Jopsimon Phambuh",
                chequeNo: "006208",
                amount: 2500,
                remarks: ""
              },
              {
                id: "ci-6",
                date: "04-Dec-26",
                particulars: "Jopsimon Phambuh",
                chequeNo: "006209",
                amount: 25e3,
                remarks: ""
              }
            ],
            chequesDeposited: []
          },
          {
            id: "ba-sbicc-2",
            bankTitle: "SBI CC BANK",
            accountNo: "30316811985",
            accountType: "CURRENT",
            odDateLabel: "",
            odParticulars: "",
            odLimitAmount: 0,
            odRemarks: "",
            bankParticulars: "BALANCE",
            bankBalanceAmount: 86400.54,
            bankRemarks: "",
            chequesIssued: [],
            chequesDeposited: []
          },
          {
            id: "ba-sbiod-3",
            bankTitle: "SBI OD BANK",
            accountNo: "41919418205",
            accountType: "OD",
            odDateLabel: "",
            odParticulars: "OD BALANCE",
            odLimitAmount: 36e5,
            odRemarks: "",
            bankParticulars: "BALANCE AS PER BANK = UTILIZE",
            bankBalanceAmount: 244609288e-2,
            bankRemarks: "",
            chequesIssued: [],
            chequesDeposited: []
          }
        ]
      }
    ],
    hoardingElectricityExpenses: [
      {
        id: "elec-202612-1",
        entryNo: "BNAS-ELEC-202612-001",
        billingMonth: "2026-12",
        siteId: "site-1",
        siteCode: "GH-GS-01",
        siteLocation: "G.S. Road, Ulubari Flyover Approach",
        siteState: "Assam",
        siteZone: "Guwahati",
        illuminationType: "Frontlit",
        ownership: "BNAS",
        landlordName: "Kamakhya Prasad Guha & Sons",
        consumerNo: "APDCL-70411892",
        mode: "AS PER METER READING",
        openingMeterReading: 14210,
        closingMeterReading: 14685,
        unitsConsumed: 475,
        ratePerUnit: 10.5,
        amount: 4987.5,
        paymentStatus: "Paid",
        paidAsOn: "2026-12-06",
        paymentMode: "NEFT",
        paymentRef: "UTR26120688412",
        remarks: "Monthly sub-meter reading verified by Guwahati field supervisor",
        createdBy: "Dipankar Kalita",
        createdAt: "2026-12-06T10:15:00.000Z",
        updatedBy: "Dipankar Kalita",
        updatedAt: "2026-12-06T10:15:00.000Z"
      },
      {
        id: "elec-202612-2",
        entryNo: "BNAS-ELEC-202612-002",
        billingMonth: "2026-12",
        siteId: "site-2",
        siteCode: "GH-BG-02",
        siteLocation: "Bhangagarh Flyover Central Median",
        siteState: "Assam",
        siteZone: "Guwahati",
        illuminationType: "Backlit",
        ownership: "BNAS",
        landlordName: "Assam Commercial Properties Trust",
        consumerNo: "APDCL-70422510",
        mode: "LUMPSUM PAYMENT",
        lumpsumAmount: 5500,
        amount: 5500,
        paymentStatus: "Paid",
        paidAsOn: "2026-12-05",
        paymentMode: "UPI",
        paymentRef: "UPI-634092817",
        remarks: "Fixed monthly electricity lumpsum payable to building society",
        createdBy: "Dipankar Kalita",
        createdAt: "2026-12-05T11:30:00.000Z",
        updatedBy: "Dipankar Kalita",
        updatedAt: "2026-12-05T11:30:00.000Z"
      },
      {
        id: "elec-202612-3",
        entryNo: "BNAS-ELEC-202612-003",
        billingMonth: "2026-12",
        siteId: "site-3",
        siteCode: "GH-ZP-03",
        siteLocation: "Zoo Road Tiniali Main Crossing",
        siteState: "Assam",
        siteZone: "Guwahati",
        illuminationType: "Frontlit",
        ownership: "BEST",
        landlordName: "Kamakhya Prasad Guha & Sons",
        consumerNo: "APDCL-70458901",
        mode: "OWN BILL PAYMENT",
        billNo: "APDCL/DEC26/88412",
        billDate: "2026-12-04",
        amount: 3840,
        paymentStatus: "Pending",
        paidAsOn: "",
        paymentMode: "Online Portal",
        paymentRef: "",
        remarks: "Own APDCL meter bill received \u2014 scheduled for online clearing",
        createdBy: "Dipankar Kalita",
        createdAt: "2026-12-05T14:20:00.000Z",
        updatedBy: "Dipankar Kalita",
        updatedAt: "2026-12-05T14:20:00.000Z"
      },
      {
        id: "elec-202612-4",
        entryNo: "BNAS-ELEC-202612-004",
        billingMonth: "2026-12",
        siteId: "site-4",
        siteCode: "GH-SM-04",
        siteLocation: "Six Mile Flyover Commercial Junction",
        siteState: "Assam",
        siteZone: "Guwahati",
        illuminationType: "Backlit",
        ownership: "BNAS",
        landlordName: "Assam Commercial Properties Trust",
        consumerNo: "APDCL-70471204",
        mode: "EMERGENCY PAYMENT",
        amount: 1850,
        paymentStatus: "Paid",
        paidAsOn: "2026-12-08",
        paymentMode: "Cash",
        paymentRef: "VCH-EMG-1208",
        remarks: "Emergency feeder reconnection & timer MCB replacement charge",
        createdBy: "Dipankar Kalita",
        createdAt: "2026-12-08T17:10:00.000Z",
        updatedBy: "Dipankar Kalita",
        updatedAt: "2026-12-08T17:10:00.000Z"
      },
      {
        id: "elec-202611-1",
        entryNo: "BNAS-ELEC-202611-001",
        billingMonth: "2026-11",
        siteId: "site-1",
        siteCode: "GH-GS-01",
        siteLocation: "G.S. Road, Ulubari Flyover Approach",
        siteState: "Assam",
        siteZone: "Guwahati",
        illuminationType: "Frontlit",
        ownership: "BNAS",
        landlordName: "Kamakhya Prasad Guha & Sons",
        consumerNo: "APDCL-70411892",
        mode: "AS PER METER READING",
        openingMeterReading: 13780,
        closingMeterReading: 14210,
        unitsConsumed: 430,
        ratePerUnit: 10.5,
        amount: 4515,
        paymentStatus: "Paid",
        paidAsOn: "2026-11-08",
        paymentMode: "NEFT",
        paymentRef: "UTR26110855109",
        remarks: "November sub-meter reading settled",
        createdBy: "Dipankar Kalita",
        createdAt: "2026-11-08T09:45:00.000Z",
        updatedBy: "Dipankar Kalita",
        updatedAt: "2026-11-08T09:45:00.000Z"
      }
    ],
    directorCalculationSheets: [
      {
        id: "dcalc-1",
        sheetNo: "DIR-CALC-2026-001",
        title: "Guwahati Prime Corridor \u2014 Q4 Campaign Margin Working",
        sheetDate: "2026-12-12",
        templateType: "Campaign P&L",
        status: "Working",
        clientOrProject: "Bharti Airtel Assam Circle (3 Prime Sites \xD7 2 Months)",
        tdsPercent: 2,
        directorNotes: "Verify night-mounting approval and negotiate 5% discount on Star Backlit flex printing before final client sign-off.",
        rows: [
          {
            id: "dcr-1",
            section: "Revenue / Billing",
            particulars: "Display Charges \u2014 3 Prime Guwahati Hoardings (2 Months)",
            operation: "ADD",
            quantity: 6,
            unitLabel: "Site-Mo",
            rate: 125e3,
            gstPercent: 18,
            baseAmount: 75e4,
            gstAmount: 135e3,
            totalAmount: 885e3,
            remarks: "GH-GS-01, GH-BG-02, GH-SM-04"
          },
          {
            id: "dcr-2",
            section: "Revenue / Billing",
            particulars: "Flex Printing & Night Mounting Recovery",
            operation: "ADD",
            quantity: 2100,
            unitLabel: "Sq.Ft",
            rate: 28,
            gstPercent: 18,
            baseAmount: 58800,
            gstAmount: 10584,
            totalAmount: 69384,
            remarks: "Star backlit + frontlit media"
          },
          {
            id: "dcr-3",
            section: "Direct Costs",
            particulars: "Landlord Site Rent Allocation (2 Months)",
            operation: "LESS",
            quantity: 2,
            unitLabel: "Months",
            rate: 145e3,
            gstPercent: 0,
            baseAmount: 29e4,
            gstAmount: 0,
            totalAmount: 29e4,
            remarks: "Pro-rata monthly rent share"
          },
          {
            id: "dcr-4",
            section: "Direct Costs",
            particulars: "Flex Print Vendor & Mounting Crew Cost",
            operation: "LESS",
            quantity: 2100,
            unitLabel: "Sq.Ft",
            rate: 16,
            gstPercent: 18,
            baseAmount: 33600,
            gstAmount: 6048,
            totalAmount: 39648,
            remarks: "Guwahati HO execution team"
          },
          {
            id: "dcr-5",
            section: "Operating Overheads",
            particulars: "Hoarding Electricity & Illumination Maintenance",
            operation: "LESS",
            quantity: 6,
            unitLabel: "Site-Mo",
            rate: 5200,
            gstPercent: 0,
            baseAmount: 31200,
            gstAmount: 0,
            totalAmount: 31200,
            remarks: "Average meter + lumpsum power cost"
          },
          {
            id: "dcr-6",
            section: "Operating Overheads",
            particulars: "GMC Tax & Field Supervision Allocation",
            operation: "LESS",
            quantity: 1,
            unitLabel: "Lumpsum",
            rate: 42e3,
            gstPercent: 0,
            baseAmount: 42e3,
            gstAmount: 0,
            totalAmount: 42e3,
            remarks: "Municipal & inspection overhead"
          }
        ],
        createdBy: "Managing Director",
        createdAt: "2026-12-12T08:30:00.000Z",
        updatedBy: "Managing Director",
        updatedAt: "2026-12-12T08:30:00.000Z"
      },
      {
        id: "dcalc-2",
        sheetNo: "DIR-CALC-2026-002",
        title: "Weekly Cash Flow & Payment Release Working",
        sheetDate: "2026-12-12",
        templateType: "Cash Flow Working",
        status: "Working",
        clientOrProject: "December Week 2 Liquidity Planning",
        tdsPercent: 0,
        directorNotes: "Release landlord rent priority tranches first after Airtel & SBI collections credit to ICICI OD account.",
        rows: [
          {
            id: "dcf-1",
            section: "Expected Inflows",
            particulars: "Expected Collection \u2014 Bharti Airtel Assam Circle",
            operation: "ADD",
            quantity: 1,
            unitLabel: "Tranche",
            rate: 62e4,
            gstPercent: 0,
            baseAmount: 62e4,
            gstAmount: 0,
            totalAmount: 62e4,
            remarks: "Committed by Friday via NEFT"
          },
          {
            id: "dcf-2",
            section: "Expected Inflows",
            particulars: "Expected Collection \u2014 SBI LHO Guwahati",
            operation: "ADD",
            quantity: 1,
            unitLabel: "Tranche",
            rate: 385e3,
            gstPercent: 0,
            baseAmount: 385e3,
            gstAmount: 0,
            totalAmount: 385e3,
            remarks: "Bill cleared by finance desk"
          },
          {
            id: "dcf-3",
            section: "Planned Outflows",
            particulars: "Approved Landlord Rent Releases",
            operation: "LESS",
            quantity: 1,
            unitLabel: "Batch",
            rate: 31e4,
            gstPercent: 0,
            baseAmount: 31e4,
            gstAmount: 0,
            totalAmount: 31e4,
            remarks: "Guwahati & Upper Assam landlords"
          },
          {
            id: "dcf-4",
            section: "Planned Outflows",
            particulars: "Flex Printing & Structure Vendor Settlement",
            operation: "LESS",
            quantity: 1,
            unitLabel: "Batch",
            rate: 245e3,
            gstPercent: 0,
            baseAmount: 245e3,
            gstAmount: 0,
            totalAmount: 245e3,
            remarks: "Against verified vendor bills"
          },
          {
            id: "dcf-5",
            section: "Planned Outflows",
            particulars: "Hoarding Electricity & Field Imprest",
            operation: "LESS",
            quantity: 1,
            unitLabel: "Batch",
            rate: 85e3,
            gstPercent: 0,
            baseAmount: 85e3,
            gstAmount: 0,
            totalAmount: 85e3,
            remarks: "Monthly APDCL + branch imprest"
          }
        ],
        createdBy: "Managing Director",
        createdAt: "2026-12-12T09:00:00.000Z",
        updatedBy: "Managing Director",
        updatedAt: "2026-12-12T09:00:00.000Z"
      }
    ]
  };
}

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var IS_VERCEL = Boolean(process.env.VERCEL);
var DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : IS_VERCEL ? "/tmp/bnas-data" : path.join(__dirname, "data");
var DB_FILE = path.join(DATA_DIR, "bnas-db.json");
var BUNDLED_SEED_DB_FILE = path.join(__dirname, "data", "bnas-db.json");
var SUPER_ADMIN_CREDENTIALS = {
  userId: process.env.SUPER_ADMIN_ID || "admin@bnas.in",
  password: process.env.SUPER_ADMIN_PASSWORD || "Bnas147258*"
};
var MOUNTING_BRANCH_PARTS = [
  "Sent to Silchar Branch FOR MOUNTING",
  "Sent to Meghalaya Branch FOR MOUNTING",
  "Sent to Tripura Branch FOR MOUNTING",
  "Sent to Guwahati HO FOR MOUNTING"
];
var GUWAHATI_HO_BRANCH = "Sent to Guwahati HO FOR MOUNTING";
var isJobBranchConfirmedFrozen = (job) => Boolean(
  job && job.mountingBranch && MOUNTING_BRANCH_PARTS.includes(job.mountingBranch) && job.branchAssignedBy && job.branchAssignedAt
);
function inferMountingBranchFromSite(siteId, siteCode, siteLocation, inventory = []) {
  const site = inventory.find((s) => siteId && s.id === siteId || siteCode && s.code === siteCode) || null;
  const hay = [
    site?.state || "",
    site?.zone || "",
    site?.location || "",
    siteCode || "",
    siteLocation || ""
  ].join(" ").toLowerCase();
  if (hay.includes("silchar") || hay.includes("barak") || hay.includes("brk") || hay.includes("karimganj") || hay.includes("hailakandi")) {
    return "Sent to Silchar Branch FOR MOUNTING";
  }
  if (hay.includes("meghalaya") || hay.includes("shillong") || hay.includes("shl") || hay.includes("tura")) {
    return "Sent to Meghalaya Branch FOR MOUNTING";
  }
  if (hay.includes("tripura") || hay.includes("agartala") || hay.includes("agt") || hay.includes("udaipur")) {
    return "Sent to Tripura Branch FOR MOUNTING";
  }
  return "Sent to Guwahati HO FOR MOUNTING";
}
function loadDatabase() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE) && BUNDLED_SEED_DB_FILE !== DB_FILE && fs.existsSync(BUNDLED_SEED_DB_FILE)) {
      fs.copyFileSync(BUNDLED_SEED_DB_FILE, DB_FILE);
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.inventory) && parsed.masters) {
        if (!Array.isArray(parsed.masters.hiredAgencies)) {
          parsed.masters.hiredAgencies = [
            "Northeast Station Media Partners",
            "Khasi Hills Outdoor Media"
          ];
        }
        if (!Array.isArray(parsed.masters.hiredAgencyRecords)) {
          parsed.masters.hiredAgencyRecords = parsed.masters.hiredAgencies.map(
            (name, idx) => ({
              id: `hag-${idx + 1}`,
              name,
              contactNo: name === "Northeast Station Media Partners" ? "9864077812" : name === "Khasi Hills Outdoor Media" ? "9436155490" : "",
              gstNo: name === "Northeast Station Media Partners" ? "18AABCN4412K1Z3" : name === "Khasi Hills Outdoor Media" ? "17AAACK8192P1Z8" : "",
              address: name === "Northeast Station Media Partners" ? "Paltan Bazar, Guwahati-781008" : name === "Khasi Hills Outdoor Media" ? "Police Bazar, Shillong-793001" : ""
            })
          );
        }
        if (!Array.isArray(parsed.masters.inactiveReasons)) {
          parsed.masters.inactiveReasons = [
            "Municipal / GMC Removal Notice",
            "Structural Damage / Unsafe",
            "Landlord Agreement Expired",
            "Road Widening / Govt Project",
            "Electricity / Illumination Fault",
            "Temporarily Dismantled"
          ];
        }
        if (!Array.isArray(parsed.masters.voucherExpenseHeads)) {
          parsed.masters.voucherExpenseHeads = createInitialDatabase().masters.voucherExpenseHeads || [];
        }
        if (!Array.isArray(parsed.masters.poPurposes)) {
          parsed.masters.poPurposes = createInitialDatabase().masters.poPurposes || [];
        }
        for (const site of parsed.inventory) {
          if (site.ownership === "HIRED" && !site.hiredAgencyName) {
            if (site.id === "site-12") {
              site.hiredAgencyName = "Northeast Station Media Partners";
            } else if (site.id === "site-13") {
              site.hiredAgencyName = "Khasi Hills Outdoor Media";
            }
          }
          if (!site.inventoryStatus) {
            site.inventoryStatus = site.status === "Blocked" ? "Inactive" : "Active";
          }
        }
        const seedLandlordFiles = {
          "lnd-1": "LND-FILE-0014",
          "lnd-2": "LND-FILE-0018",
          "lnd-3": "LND-FILE-0021",
          "lnd-4": "LND-FILE-0025"
        };
        for (const landlord of parsed.masters.landlords || []) {
          if (!landlord.officeFileNo) {
            const matchedAgr = (parsed.landlordAgreements || []).find(
              (a) => a.landlordId === landlord.id && a.fileNo
            );
            landlord.officeFileNo = matchedAgr?.fileNo || seedLandlordFiles[landlord.id] || "";
          }
        }
        for (const agr of parsed.landlordAgreements || []) {
          if (!agr.paidUptoDate) {
            if (agr.id === "agr-1") agr.paidUptoDate = "2026-10-31";
            if (agr.id === "agr-2") agr.paidUptoDate = "2026-08-31";
          }
          if (!agr.importantNotes) {
            if (agr.id === "agr-1") {
              agr.importantNotes = "TDS 10% u/s 194I applicable; cheque/NEFT by 5th of every month.";
            } else if (agr.id === "agr-2") {
              agr.importantNotes = "Expired on 30-09-2026; society requested 5% escalation on renewal.";
            }
          }
        }
        for (const bkg of parsed.bookings || []) {
          for (const li of bkg.lineItems || []) {
            if (!li.mountingOption) {
              li.mountingOption = "Mounting Execution";
            }
          }
        }
        for (const job of parsed.mountingJobs || []) {
          if (!job.mountingOption) {
            const matchedBkg = (parsed.bookings || []).find((b) => b.id === job.bookingId);
            const matchedLi = matchedBkg?.lineItems?.find((li) => li.id === job.lineItemId);
            job.mountingOption = matchedLi?.mountingOption || "Mounting Execution";
          }
          const legacyAlreadyStarted = job.status === "Worker Assigned" || job.status === "Mounted" || Boolean(job.workerId || job.poNumber);
          if (legacyAlreadyStarted) {
            if (!job.mountingBranch || !MOUNTING_BRANCH_PARTS.includes(job.mountingBranch)) {
              job.mountingBranch = inferMountingBranchFromSite(
                job.siteId,
                job.siteCode,
                job.siteLocation,
                parsed.inventory || []
              );
            }
            if (!job.branchAssignedBy) {
              job.branchAssignedBy = job.confirmedBy || "Operations";
            }
            if (!job.branchAssignedAt) {
              job.branchAssignedAt = job.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
            }
          } else if (job.branchAssignedBy && job.branchAssignedAt) {
            if (!job.mountingBranch || !MOUNTING_BRANCH_PARTS.includes(job.mountingBranch)) {
              job.mountingBranch = inferMountingBranchFromSite(
                job.siteId,
                job.siteCode,
                job.siteLocation,
                parsed.inventory || []
              );
            }
          }
        }
        for (const po of parsed.purchaseOrders || []) {
          if (Array.isArray(po.items)) {
            for (const it of po.items) {
              if (!it.size || !it.lightingType) {
                const matchedSite = (parsed.inventory || []).find(
                  (s) => it.siteId && s.id === it.siteId || it.siteCode && s.code === it.siteCode
                );
                if (matchedSite) {
                  if (!it.size && matchedSite.widthFt && matchedSite.heightFt) {
                    it.size = `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`;
                  }
                  if (!it.widthFt && matchedSite.widthFt) it.widthFt = matchedSite.widthFt;
                  if (!it.heightFt && matchedSite.heightFt) it.heightFt = matchedSite.heightFt;
                  if (!it.lightingType && matchedSite.type) it.lightingType = matchedSite.type;
                }
              }
            }
          }
          if ((!po.size || !po.lightingType) && (po.siteId || po.siteCode)) {
            const matchedSite = (parsed.inventory || []).find(
              (s) => po.siteId && s.id === po.siteId || po.siteCode && s.code === po.siteCode
            );
            if (matchedSite) {
              if (!po.size && matchedSite.widthFt && matchedSite.heightFt) {
                po.size = `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`;
              }
              if (!po.lightingType && matchedSite.type) {
                po.lightingType = matchedSite.type;
              }
            }
          }
        }
        if (!Array.isArray(parsed.flexReceipts)) {
          parsed.flexReceipts = createInitialDatabase().flexReceipts;
        }
        for (const r of parsed.flexReceipts || []) {
          if (!r.receivedTime && r.createdAt) {
            const d = new Date(r.createdAt);
            if (!Number.isNaN(d.getTime())) {
              r.receivedTime = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
            }
          }
          if (r.mountingJobId && !r.movedToMountingJob) {
            r.movedToMountingJob = true;
          }
          const linkedJob = (parsed.mountingJobs || []).find(
            (j) => r.mountingJobId && j.id === r.mountingJobId || r.bookingId && r.lineItemId && j.bookingId === r.bookingId && j.lineItemId === r.lineItemId
          );
          if (linkedJob) {
            r.mountingJobId = linkedJob.id;
            r.movedToMountingJob = true;
            if (!r.movedToMountingJobAt) {
              r.movedToMountingJobAt = r.createdAt || linkedJob.updatedAt;
            }
            if (!linkedJob.flexReceiptId) linkedJob.flexReceiptId = r.id;
            if (!linkedJob.flexReceiptNo) linkedJob.flexReceiptNo = r.receiptNo;
            if (r.receivedTime && !linkedJob.flexReceivedTime) {
              linkedJob.flexReceivedTime = r.receivedTime;
            }
            if (r.movedToMountingJobAt && !linkedJob.flexMovedToJobAt) {
              linkedJob.flexMovedToJobAt = r.movedToMountingJobAt;
            }
            if (r.despatchDate && !linkedJob.flexDespatchDate) {
              linkedJob.flexDespatchDate = r.despatchDate;
            }
            if (r.despatchTime && !linkedJob.flexDespatchTime) {
              linkedJob.flexDespatchTime = r.despatchTime;
            }
          }
          if (r.despatchStatus === "Dispatched to Worker" && !r.despatchNo) {
            let maxDsp = 0;
            for (const other of parsed.flexReceipts || []) {
              const dm = /(\d+)$/.exec(other.despatchNo || "");
              if (dm) maxDsp = Math.max(maxDsp, Number(dm[1]));
            }
            r.despatchNo = `BNAS-DSP-2026-${String(maxDsp + 1).padStart(3, "0")}`;
          }
        }
        for (const p of parsed.campaignPhotos || []) {
          const rawStage = String(p.stage || "");
          if (rawStage === "Middle Mounting") p.stage = "Middle Monitoring";
          else if (rawStage === "End Date") p.stage = "End Date Monitoring";
          else if (rawStage === "Remounting Photo") p.stage = "Remounting";
        }
        for (const job of parsed.mountingJobs || []) {
          const matchedFirstPhoto = (parsed.campaignPhotos || []).find(
            (p) => p.stage === "First Mounting" && (p.bookingId && p.bookingId === job.bookingId && (p.siteId === job.siteId || p.siteCode === job.siteCode) || p.bookingNo && p.bookingNo === job.bookingNo && p.siteCode === job.siteCode)
          );
          if (matchedFirstPhoto) {
            if (!matchedFirstPhoto.mountingDate && matchedFirstPhoto.uploadedAt) {
              matchedFirstPhoto.mountingDate = matchedFirstPhoto.uploadedAt.slice(0, 10);
            }
            if (!job.firstMountingPhotoId) {
              job.firstMountingPhotoId = matchedFirstPhoto.id;
            }
            if (!job.firstMountingDate) {
              job.firstMountingDate = matchedFirstPhoto.mountingDate || (matchedFirstPhoto.uploadedAt ? matchedFirstPhoto.uploadedAt.slice(0, 10) : void 0);
            }
          }
        }
        if (!Array.isArray(parsed.hrEmployees) || !Array.isArray(parsed.hrAttendance) || !Array.isArray(parsed.hrLeaves) || !Array.isArray(parsed.hrPayrolls) || !Array.isArray(parsed.employeeVouchers) || !Array.isArray(parsed.tourReports) || !Array.isArray(parsed.employeeBudgets) || !Array.isArray(parsed.dailyConveyances) || !Array.isArray(parsed.hrDutyTrips)) {
          const seed = createInitialDatabase();
          if (!Array.isArray(parsed.hrEmployees)) parsed.hrEmployees = seed.hrEmployees;
          if (!Array.isArray(parsed.hrAttendance)) parsed.hrAttendance = seed.hrAttendance;
          if (!Array.isArray(parsed.hrLeaves)) parsed.hrLeaves = seed.hrLeaves;
          if (!Array.isArray(parsed.hrPayrolls)) parsed.hrPayrolls = seed.hrPayrolls;
          if (!Array.isArray(parsed.employeeVouchers))
            parsed.employeeVouchers = seed.employeeVouchers;
          if (!Array.isArray(parsed.tourReports)) parsed.tourReports = seed.tourReports;
          if (!Array.isArray(parsed.employeeBudgets))
            parsed.employeeBudgets = seed.employeeBudgets;
          if (!Array.isArray(parsed.dailyConveyances))
            parsed.dailyConveyances = seed.dailyConveyances;
          if (!Array.isArray(parsed.hrDutyTrips))
            parsed.hrDutyTrips = seed.hrDutyTrips;
        }
        if (!Array.isArray(parsed.billingDespatches)) {
          parsed.billingDespatches = createInitialDatabase().billingDespatches;
        }
        if (!Array.isArray(parsed.clientAdjustments)) {
          parsed.clientAdjustments = [];
        }
        if (!Array.isArray(parsed.liabilitySheets) || parsed.liabilitySheets.length === 0) {
          parsed.liabilitySheets = createInitialDatabase().liabilitySheets;
        }
        if (!Array.isArray(parsed.bankBalanceReports) || parsed.bankBalanceReports.length === 0) {
          parsed.bankBalanceReports = createInitialDatabase().bankBalanceReports;
        }
        if (!Array.isArray(parsed.hoardingElectricityExpenses)) {
          parsed.hoardingElectricityExpenses = createInitialDatabase().hoardingElectricityExpenses;
        }
        if (!Array.isArray(parsed.directorCalculationSheets)) {
          parsed.directorCalculationSheets = createInitialDatabase().directorCalculationSheets;
        }
        if (Array.isArray(parsed.tasks) && !parsed.tasks.some((t) => t.directorFocus)) {
          const seedDirTasks = createInitialDatabase().tasks.filter((t) => t.directorFocus);
          const existingIds = new Set(parsed.tasks.map((t) => t.id));
          const toPrepend = seedDirTasks.filter((t) => !existingIds.has(t.id));
          if (toPrepend.length > 0) {
            parsed.tasks = [...toPrepend, ...parsed.tasks];
          }
        }
        const allowedVoucherTypes = [
          "Petty Cash Voucher",
          "Payment Voucher",
          "Journal Voucher (Advance / Imprest)"
        ];
        for (const v of parsed.employeeVouchers || []) {
          if (!allowedVoucherTypes.includes(v.voucherType)) {
            const legacy = String(v.voucherType || "");
            v.voucherType = legacy.includes("Advance") || legacy.includes("Imprest") || legacy.includes("Tour") ? "Journal Voucher (Advance / Imprest)" : legacy.includes("Petty") ? "Petty Cash Voucher" : "Payment Voucher";
          }
          if (v.paymentMode !== "Cash" && v.paymentMode !== "Bank") {
            const legacyMode = String(v.paymentMode || "");
            if (legacyMode === "Cheque") {
              v.paymentMode = "Bank";
              v.bankMode = v.bankMode || "Cheque";
            } else if (legacyMode.includes("Bank") || legacyMode.includes("NEFT") || legacyMode.includes("UPI") || legacyMode.includes("RTGS") || legacyMode.includes("IMPS")) {
              v.paymentMode = "Bank";
              v.bankMode = v.bankMode || "NEFT";
              if (!v.bankRefNo) v.bankRefNo = "NEFT-882410";
              if (!v.bankRefDate) v.bankRefDate = v.voucherDate;
            } else {
              v.paymentMode = "Cash";
            }
          }
        }
        const vouchersList = parsed.employeeVouchers || [];
        const needsMigration = vouchersList.some(
          (v) => !/^BNAS\/(CASH|BANK)\/\d{4}\/\d+$/.test(String(v.voucherNo || ""))
        );
        if (needsMigration) {
          const counters = {};
          for (const v of vouchersList) {
            const m = String(v.voucherNo || "").match(/^(BNAS\/(?:CASH|BANK)\/\d{4}\/)(\d+)$/);
            if (m) {
              counters[m[1]] = Math.max(counters[m[1]] || 0, parseInt(m[2], 10) || 0);
            }
          }
          for (const v of [...vouchersList].reverse()) {
            if (!/^BNAS\/(CASH|BANK)\/\d{4}\/\d+$/.test(String(v.voucherNo || ""))) {
              const yr = String(v.voucherDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 4) || "2026";
              const modeSeg = v.paymentMode === "Bank" ? "BANK" : "CASH";
              const prefix = `BNAS/${modeSeg}/${yr}/`;
              const nextSl = (counters[prefix] || 0) + 1;
              counters[prefix] = nextSl;
              v.voucherNo = `${prefix}${String(nextSl).padStart(3, "0")}`;
            }
          }
        }
        const expensesList = parsed.expenses || [];
        const taxExpensesNeedingJv = expensesList.some(
          (ex) => String(ex.expenseHead || "").toLowerCase().includes("tax") && !/^BNAS-JV-\d{4}-\d+$/.test(String(ex.journalNo || ""))
        );
        if (taxExpensesNeedingJv) {
          const jvCounters = {};
          for (const ex of expensesList) {
            const m = String(ex.journalNo || "").match(/^(BNAS-JV-\d{4}-)(\d+)$/);
            if (m) {
              jvCounters[m[1]] = Math.max(jvCounters[m[1]] || 0, parseInt(m[2], 10) || 0);
            }
          }
          for (const ex of [...expensesList].reverse()) {
            if (String(ex.expenseHead || "").toLowerCase().includes("tax") && !/^BNAS-JV-\d{4}-\d+$/.test(String(ex.journalNo || ""))) {
              const yr = String(ex.expenseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 4) || "2026";
              const prefix = `BNAS-JV-${yr}-`;
              const nextSeq = (jvCounters[prefix] || 0) + 1;
              jvCounters[prefix] = nextSeq;
              ex.journalNo = `${prefix}${String(nextSeq).padStart(3, "0")}`;
            }
          }
        }
        const expensesNeedingExpNo = expensesList.some(
          (ex) => !/^BNAS-EXP-\d{4}-\d+$/.test(String(ex.expenseNo || ""))
        );
        if (expensesNeedingExpNo) {
          const expCounters = {};
          for (const ex of expensesList) {
            const m = String(ex.expenseNo || "").match(/^(BNAS-EXP-\d{4}-)(\d+)$/);
            if (m) {
              expCounters[m[1]] = Math.max(expCounters[m[1]] || 0, parseInt(m[2], 10) || 0);
            }
          }
          for (const ex of [...expensesList].reverse()) {
            if (!/^BNAS-EXP-\d{4}-\d+$/.test(String(ex.expenseNo || ""))) {
              const yr = String(ex.expenseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 4) || "2026";
              const prefix = `BNAS-EXP-${yr}-`;
              const nextSeq = (expCounters[prefix] || 0) + 1;
              expCounters[prefix] = nextSeq;
              ex.expenseNo = `${prefix}${String(nextSeq).padStart(3, "0")}`;
            }
          }
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error("Failed to read existing database, initializing seed data:", err);
  }
  const initial = createInitialDatabase();
  saveDatabase(initial);
  return initial;
}
function saveDatabase(state) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to persist database:", err);
  }
}
function verifySuperAdmin(headers, body) {
  const headerId = String(headers["x-super-admin-id"] || (body?.superAdminId ?? "")).trim().toLowerCase();
  const headerPass = String(headers["x-super-admin-password"] || (body?.superAdminPassword ?? "")).trim();
  return headerId === SUPER_ADMIN_CREDENTIALS.userId.toLowerCase() && headerPass === SUPER_ADMIN_CREDENTIALS.password;
}
async function createServerApp(options) {
  const enableSockets = options?.enableSockets ?? !IS_VERCEL;
  let db = loadDatabase();
  const app = express();
  app.use(express.json({ limit: "25mb" }));
  const server = enableSockets ? http.createServer(app) : null;
  const wss = server ? new WebSocketServer({ server, path: "/ws" }) : null;
  const onlineClients = /* @__PURE__ */ new Map();
  function broadcastPresence() {
    if (!wss) return;
    const members = Array.from(onlineClients.values());
    const payload = JSON.stringify({ type: "presence:update", members });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }
  function broadcastState(eventLabel, actor) {
    saveDatabase(db);
    if (!wss) return;
    const payload = JSON.stringify({
      type: "state:updated",
      state: db,
      eventLabel,
      actor,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }
  if (wss) {
    wss.on("connection", (ws) => {
      const clientId = `ws-${Math.random().toString(36).slice(2, 9)}`;
      onlineClients.set(ws, {
        clientId,
        name: "Team Member",
        department: "Management",
        role: "Executive",
        activeModule: "inventory",
        lastSeen: (/* @__PURE__ */ new Date()).toISOString()
      });
      ws.send(JSON.stringify({ type: "state:init", state: db, clientId }));
      broadcastPresence();
      ws.on("message", (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.type === "presence:announce") {
            const existing = onlineClients.get(ws);
            if (existing) {
              onlineClients.set(ws, {
                ...existing,
                name: String(msg.name || existing.name),
                department: msg.department || existing.department,
                role: String(msg.role || existing.role),
                activeModule: String(msg.activeModule || existing.activeModule),
                lastSeen: (/* @__PURE__ */ new Date()).toISOString()
              });
              broadcastPresence();
            }
          }
        } catch {
        }
      });
      ws.on("close", () => {
        onlineClients.delete(ws);
        broadcastPresence();
      });
    });
  }
  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get("/api/public-config", (_req, res) => {
    res.json({
      mapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || ""
    });
  });
  app.get("/api/gps-map-thumbnail", async (req, res) => {
    const zParam = Number(req.query.z);
    const xParam = Number(req.query.x);
    const yParam = Number(req.query.y);
    if (Number.isInteger(zParam) && Number.isInteger(xParam) && Number.isInteger(yParam) && zParam >= 1 && zParam <= 19) {
      try {
        const tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zParam}/${yParam}/${xParam}`;
        const upstream = await fetch(tileUrl);
        if (!upstream.ok) return res.status(204).end();
        const contentType = upstream.headers.get("content-type") || "image/jpeg";
        if (!contentType.startsWith("image/")) return res.status(204).end();
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.setHeader("Content-Type", contentType);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(buf);
      } catch {
        return res.status(204).end();
      }
    }
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(204).end();
    }
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "";
    if (apiKey) {
      try {
        const staticUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat.toFixed(
          6
        )},${lng.toFixed(6)}&zoom=17&size=260x260&maptype=hybrid&key=${encodeURIComponent(
          apiKey
        )}`;
        const upstream = await fetch(staticUrl);
        if (upstream.ok) {
          const contentType = upstream.headers.get("content-type") || "image/png";
          if (contentType.startsWith("image/")) {
            const buf = Buffer.from(await upstream.arrayBuffer());
            res.setHeader("Content-Type", contentType);
            res.setHeader("Cache-Control", "public, max-age=3600");
            return res.send(buf);
          }
        }
      } catch {
      }
    }
    try {
      const z = 17;
      const n = Math.pow(2, z);
      const xTile = Math.floor((lng + 180) / 360 * n);
      const latRad = lat * Math.PI / 180;
      const yTile = Math.floor(
        (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n
      );
      const tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${yTile}/${xTile}`;
      const upstream = await fetch(tileUrl);
      if (!upstream.ok) return res.status(204).end();
      const contentType = upstream.headers.get("content-type") || "image/jpeg";
      if (!contentType.startsWith("image/")) return res.status(204).end();
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(buf);
    } catch {
      return res.status(204).end();
    }
  });
  app.get("/api/state", (_req, res) => {
    res.json(db);
  });
  app.post("/api/auth/verify-super-admin", (req, res) => {
    const { userId, password } = req.body || {};
    if (String(userId || "").trim().toLowerCase() === SUPER_ADMIN_CREDENTIALS.userId.toLowerCase() && String(password || "").trim() === SUPER_ADMIN_CREDENTIALS.password) {
      return res.json({ authorized: true, userId: SUPER_ADMIN_CREDENTIALS.userId });
    }
    return res.status(401).json({
      authorized: false,
      error: "Invalid Super Admin User ID or Password."
    });
  });
  app.post("/api/auth/verify-user-email", (req, res) => {
    const { userId, code } = req.body || {};
    const user = db.masters.users.find((u) => u.id === userId || u.userId === userId);
    if (!user) {
      return res.status(404).json({ error: "User account not found." });
    }
    if (user.confirmationCode && String(code || "").trim() !== user.confirmationCode) {
      return res.status(400).json({ error: "Invalid email confirmation code." });
    }
    user.emailVerified = true;
    user.confirmationCode = void 0;
    broadcastState(`Email verified for ${user.name}`, user.name);
    return res.json({ verified: true, user });
  });
  app.post("/api/inventory", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: "Super Admin User ID & Password required to add hoarding inventory." });
    }
    const siteData = req.body.site;
    if (!siteData?.code || !siteData?.location) {
      return res.status(400).json({ error: "Site Code and Location are required." });
    }
    const widthFt = Number(siteData.widthFt || 0);
    const heightFt = Number(siteData.heightFt || 0);
    const totalSqFt = Number(siteData.totalSqFt || widthFt * heightFt);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const isHired = String(siteData.ownership || "").toUpperCase() === "HIRED";
    const hiredAgencyName = isHired ? String(siteData.hiredAgencyName || "").trim() : "";
    if (isHired && hiredAgencyName) {
      if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
      if (!db.masters.hiredAgencies.includes(hiredAgencyName)) {
        db.masters.hiredAgencies.push(hiredAgencyName);
      }
      if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
      if (!db.masters.hiredAgencyRecords.some(
        (a) => a.name.toLowerCase() === hiredAgencyName.toLowerCase()
      )) {
        db.masters.hiredAgencyRecords.push({
          id: `hag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: hiredAgencyName
        });
      }
    }
    const inventoryStatus = String(siteData.inventoryStatus || "Active") === "Inactive" ? "Inactive" : "Active";
    const inactiveReason = inventoryStatus === "Inactive" ? String(siteData.inactiveReason || "").trim() : "";
    if (inventoryStatus === "Inactive" && inactiveReason) {
      if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
      if (!db.masters.inactiveReasons.includes(inactiveReason)) {
        db.masters.inactiveReasons.push(inactiveReason);
      }
    }
    const newSite = {
      id: `site-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: String(siteData.code).trim(),
      location: String(siteData.location).trim(),
      facingDirection: String(siteData.facingDirection || "Main Road Facing"),
      state: String(siteData.state || "Assam"),
      zone: String(siteData.zone || "Guwahati"),
      mediaType: String(siteData.mediaType || "Hoarding"),
      type: String(siteData.type || "Frontlit"),
      status: inventoryStatus === "Inactive" ? "Blocked" : siteData.status || "Available",
      inventoryStatus,
      inactiveReason: inventoryStatus === "Inactive" ? inactiveReason : void 0,
      dateOfErection: siteData.dateOfErection ? String(siteData.dateOfErection).trim() : void 0,
      widthFt,
      heightFt,
      totalSqFt,
      position: siteData.position || "Rooftop",
      ownership: String(siteData.ownership || "BNAS"),
      lat: Number(siteData.lat || 26.1445),
      lng: Number(siteData.lng || 91.7362),
      landlordId: isHired ? null : siteData.landlordId || null,
      landlordName: isHired ? "N/A" : String(siteData.landlordName || "Unassigned"),
      hiredAgencyName: isHired ? hiredAgencyName : void 0,
      photos: siteData.photos || {
        gpsShortView: "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg",
        gpsLongView: "/src/assets/images/rooftop_billboard_commercial_1794554809501.jpg",
        normalShortView: "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg",
        normalLongView: "/src/assets/images/unipole_highway_assam_1794554810064.jpg",
        paperDatedPhoto: "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg"
      },
      defaultRatePerSqFt: Number(siteData.defaultRatePerSqFt || 85),
      createdAt: now,
      updatedAt: now
    };
    db.inventory.unshift(newSite);
    broadcastState(`Added site ${newSite.code}`, "Super Admin");
    return res.json(newSite);
  });
  app.post("/api/inventory/bulk-import", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: "Super Admin User ID & Password required to import inventory." });
    }
    const sites = Array.isArray(req.body.sites) ? req.body.sites : [];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    let added = 0;
    for (const raw of sites) {
      if (!raw.code || !raw.location) continue;
      const exists = db.inventory.some(
        (s) => s.code.toLowerCase() === String(raw.code).trim().toLowerCase()
      );
      if (exists) continue;
      const widthFt = Number(raw.widthFt || 30);
      const heightFt = Number(raw.heightFt || 20);
      const ownership = String(raw.ownership || "BNAS").toUpperCase();
      const isHired = ownership === "HIRED";
      const hiredAgencyName = isHired ? String(raw.hiredAgencyName || "").trim() : "";
      if (isHired && hiredAgencyName) {
        if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
        if (!db.masters.hiredAgencies.includes(hiredAgencyName)) {
          db.masters.hiredAgencies.push(hiredAgencyName);
        }
        if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
        if (!db.masters.hiredAgencyRecords.some(
          (a) => a.name.toLowerCase() === hiredAgencyName.toLowerCase()
        )) {
          db.masters.hiredAgencyRecords.push({
            id: `hag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: hiredAgencyName
          });
        }
      }
      const bulkInvStatus = String(raw.inventoryStatus || "Active") === "Inactive" ? "Inactive" : "Active";
      const bulkInactiveReason = bulkInvStatus === "Inactive" ? String(raw.inactiveReason || "").trim() : "";
      if (bulkInvStatus === "Inactive" && bulkInactiveReason) {
        if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
        if (!db.masters.inactiveReasons.includes(bulkInactiveReason)) {
          db.masters.inactiveReasons.push(bulkInactiveReason);
        }
      }
      db.inventory.unshift({
        id: `site-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: String(raw.code).trim(),
        location: String(raw.location).trim(),
        facingDirection: String(raw.facingDirection || "Main Traffic"),
        state: String(raw.state || "Assam"),
        zone: String(raw.zone || "Guwahati"),
        mediaType: String(raw.mediaType || "Hoarding"),
        type: String(raw.type || "Frontlit"),
        status: bulkInvStatus === "Inactive" ? "Blocked" : raw.status || "Available",
        inventoryStatus: bulkInvStatus,
        inactiveReason: bulkInvStatus === "Inactive" ? bulkInactiveReason : void 0,
        dateOfErection: raw.dateOfErection ? String(raw.dateOfErection).trim() : void 0,
        widthFt,
        heightFt,
        totalSqFt: Number(raw.totalSqFt || widthFt * heightFt),
        position: raw.position === "Ground" ? "Ground" : "Rooftop",
        ownership,
        lat: Number(raw.lat || 26.15),
        lng: Number(raw.lng || 91.75),
        landlordId: isHired ? null : raw.landlordId || null,
        landlordName: isHired ? "N/A" : String(raw.landlordName || "Unassigned"),
        hiredAgencyName: isHired ? hiredAgencyName : void 0,
        photos: {
          gpsShortView: "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg",
          gpsLongView: "/src/assets/images/rooftop_billboard_commercial_1794554809501.jpg",
          normalShortView: "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg",
          normalLongView: "/src/assets/images/unipole_highway_assam_1794554810064.jpg",
          paperDatedPhoto: "/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg"
        },
        defaultRatePerSqFt: Number(raw.defaultRatePerSqFt || 85),
        createdAt: now,
        updatedAt: now
      });
      added += 1;
    }
    broadcastState(`Imported ${added} sites from Excel`, "Super Admin");
    return res.json({ imported: added });
  });
  app.put("/api/inventory/:id", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: "Super Admin User ID & Password required to modify hoarding inventory." });
    }
    const existing = db.inventory.find((s) => s.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Hoarding site not found." });
    }
    const siteData = req.body.site;
    if (!siteData?.code || !siteData?.location) {
      return res.status(400).json({ error: "Site Code and Location are required." });
    }
    const trimmedCode = String(siteData.code).trim();
    const duplicate = db.inventory.some(
      (s) => s.id !== existing.id && s.code.toLowerCase() === trimmedCode.toLowerCase()
    );
    if (duplicate) {
      return res.status(400).json({ error: `Another hoarding site already uses code "${trimmedCode}".` });
    }
    const widthFt = Number(siteData.widthFt ?? existing.widthFt);
    const heightFt = Number(siteData.heightFt ?? existing.heightFt);
    const totalSqFt = Number(siteData.totalSqFt || widthFt * heightFt);
    const ownership = String(siteData.ownership || existing.ownership);
    const isHired = ownership.toUpperCase() === "HIRED";
    const hiredAgencyName = isHired ? String(siteData.hiredAgencyName || "").trim() : "";
    if (isHired && hiredAgencyName) {
      if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
      if (!db.masters.hiredAgencies.includes(hiredAgencyName)) {
        db.masters.hiredAgencies.push(hiredAgencyName);
      }
      if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
      if (!db.masters.hiredAgencyRecords.some(
        (a) => a.name.toLowerCase() === hiredAgencyName.toLowerCase()
      )) {
        db.masters.hiredAgencyRecords.push({
          id: `hag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: hiredAgencyName
        });
      }
    }
    const inventoryStatus = String(siteData.inventoryStatus ?? existing.inventoryStatus ?? "Active") === "Inactive" ? "Inactive" : "Active";
    const inactiveReason = inventoryStatus === "Inactive" ? String(siteData.inactiveReason ?? existing.inactiveReason ?? "").trim() : "";
    if (inventoryStatus === "Inactive" && inactiveReason) {
      if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
      if (!db.masters.inactiveReasons.includes(inactiveReason)) {
        db.masters.inactiveReasons.push(inactiveReason);
      }
    }
    const updated = {
      ...existing,
      code: trimmedCode,
      location: String(siteData.location).trim(),
      facingDirection: String(siteData.facingDirection ?? existing.facingDirection),
      state: String(siteData.state || existing.state),
      zone: String(siteData.zone || existing.zone),
      mediaType: String(siteData.mediaType || existing.mediaType),
      type: String(siteData.type || existing.type),
      status: inventoryStatus === "Inactive" ? "Blocked" : siteData.status || (existing.status === "Blocked" ? "Available" : existing.status),
      inventoryStatus,
      inactiveReason: inventoryStatus === "Inactive" ? inactiveReason : void 0,
      dateOfErection: siteData.dateOfErection !== void 0 ? String(siteData.dateOfErection || "").trim() || void 0 : existing.dateOfErection,
      widthFt,
      heightFt,
      totalSqFt,
      position: siteData.position || existing.position,
      ownership,
      lat: Number(siteData.lat ?? existing.lat),
      lng: Number(siteData.lng ?? existing.lng),
      landlordId: isHired ? null : siteData.landlordId ?? existing.landlordId ?? null,
      landlordName: isHired ? "N/A" : String(siteData.landlordName || existing.landlordName || "Unassigned"),
      hiredAgencyName: isHired ? hiredAgencyName : void 0,
      photos: siteData.photos || existing.photos,
      defaultRatePerSqFt: Number(siteData.defaultRatePerSqFt ?? existing.defaultRatePerSqFt),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.inventory = db.inventory.map((s) => s.id === existing.id ? updated : s);
    broadcastState(`Modified site ${updated.code}`, "Super Admin");
    return res.json(updated);
  });
  app.delete("/api/inventory/:id", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: "Super Admin User ID & Password required to delete inventory." });
    }
    const target = db.inventory.find((s) => s.id === req.params.id);
    if (!target) return res.status(404).json({ error: "Site not found." });
    db.inventory = db.inventory.filter((s) => s.id !== req.params.id);
    broadcastState(`Deleted site ${target.code}`, "Super Admin");
    return res.json({ deleted: true });
  });
  app.patch("/api/inventory/:id/status", (req, res) => {
    const site = db.inventory.find((s) => s.id === req.params.id);
    if (!site) return res.status(404).json({ error: "Site not found." });
    site.status = req.body.status || site.status;
    site.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    broadcastState(`Updated status for ${site.code} to ${site.status}`, req.body.actor || "Team");
    return res.json(site);
  });
  app.post("/api/masters/:kind", (req, res) => {
    const { kind } = req.params;
    const payload = req.body;
    const id = `${kind.slice(0, 3)}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    switch (kind) {
      case "clients":
        db.masters.clients.push({
          id,
          ...payload,
          openingBalanceAsOn010426: Number(payload.openingBalanceAsOn010426 || 0),
          openingBalanceDate: typeof payload.openingBalanceDate === "string" && payload.openingBalanceDate.trim() ? payload.openingBalanceDate.trim() : "2026-04-01"
        });
        break;
      case "campaigns":
        db.masters.campaigns.push({ id, ...payload });
        break;
      case "landlords":
        db.masters.landlords.push({
          id,
          name: String(payload.name || "").trim(),
          officeFileNo: String(payload.officeFileNo || "").trim(),
          contactNo: String(payload.contactNo || "").trim(),
          email: payload.email ? String(payload.email).trim() : void 0,
          address: payload.address ? String(payload.address).trim() : void 0
        });
        break;
      case "workers":
        db.masters.workers.push({ id, ...payload });
        break;
      case "revenueHeads":
        if (!db.masters.revenueHeads.includes(payload.name)) db.masters.revenueHeads.push(payload.name);
        break;
      case "ownerships":
        if (!db.masters.ownerships.includes(payload.name)) db.masters.ownerships.push(payload.name);
        break;
      case "hiredAgencies": {
        const agencyName = String(payload.name || "").trim();
        if (!agencyName) break;
        if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
        if (!db.masters.hiredAgencies.includes(agencyName)) {
          db.masters.hiredAgencies.push(agencyName);
        }
        if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
        if (!db.masters.hiredAgencyRecords.some(
          (a) => a.name.toLowerCase() === agencyName.toLowerCase()
        )) {
          db.masters.hiredAgencyRecords.push({
            id,
            name: agencyName,
            contactNo: String(payload.contactNo || "").trim(),
            gstNo: String(payload.gstNo || "").trim(),
            address: String(payload.address || "").trim()
          });
        }
        break;
      }
      case "states":
        if (!db.masters.states.includes(payload.name)) {
          db.masters.states.push(payload.name);
          db.masters.zonesByState[payload.name] = [];
        }
        break;
      case "zones":
        if (!db.masters.zonesByState[payload.state]) db.masters.zonesByState[payload.state] = [];
        if (!db.masters.zonesByState[payload.state].includes(payload.zone)) {
          db.masters.zonesByState[payload.state].push(payload.zone);
        }
        break;
      case "mediaTypes":
        if (!db.masters.mediaTypes.includes(payload.name)) db.masters.mediaTypes.push(payload.name);
        break;
      case "expenseHeads":
        if (!db.masters.expenseHeads.includes(payload.name)) db.masters.expenseHeads.push(payload.name);
        break;
      case "voucherExpenseHeads": {
        const headName = String(payload.name || "").trim();
        if (!headName) break;
        if (!Array.isArray(db.masters.voucherExpenseHeads)) {
          db.masters.voucherExpenseHeads = [];
        }
        const exists = db.masters.voucherExpenseHeads.some(
          (h) => h.toLowerCase() === headName.toLowerCase()
        );
        if (!exists) {
          db.masters.voucherExpenseHeads.push(headName);
        }
        break;
      }
      case "poPurposes": {
        const purposeName = String(payload.name || "").trim();
        if (!purposeName) break;
        if (!Array.isArray(db.masters.poPurposes)) {
          db.masters.poPurposes = createInitialDatabase().masters.poPurposes || [];
        }
        const exists = db.masters.poPurposes.some(
          (p) => p.toLowerCase() === purposeName.toLowerCase()
        );
        if (!exists) {
          db.masters.poPurposes.push(purposeName);
        }
        break;
      }
      case "inactiveReasons": {
        const reason = String(payload.name || "").trim();
        if (!reason) break;
        if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
        if (!db.masters.inactiveReasons.includes(reason)) {
          db.masters.inactiveReasons.push(reason);
        }
        break;
      }
      case "users": {
        const confirmationCode = String(Math.floor(1e5 + Math.random() * 9e5));
        db.masters.users.push({
          id,
          userId: payload.email || payload.userId,
          name: payload.name,
          email: payload.email,
          department: payload.department || "Marketing",
          role: payload.role || "Executive",
          emailVerified: false,
          confirmationCode,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        break;
      }
      default:
        return res.status(400).json({ error: `Unknown master type: ${kind}` });
    }
    broadcastState(`Updated ${kind} master`, payload.actor || "Admin");
    return res.json({ ok: true, masters: db.masters });
  });
  app.delete("/api/masters/voucherExpenseHeads", (req, res) => {
    const headName = String(req.body?.name || "").trim();
    if (!headName) {
      return res.status(400).json({ error: "Expense head name is required." });
    }
    const current = db.masters.voucherExpenseHeads || [];
    db.masters.voucherExpenseHeads = current.filter((h) => h !== headName);
    broadcastState(`Removed voucher expense head "${headName}"`, req.body?.actor || "Admin");
    return res.json({ ok: true, masters: db.masters });
  });
  app.delete("/api/masters/poPurposes", (req, res) => {
    const purposeName = String(req.body?.name || "").trim();
    if (!purposeName) {
      return res.status(400).json({ error: "PO Purpose name is required." });
    }
    const current = db.masters.poPurposes || [];
    db.masters.poPurposes = current.filter((p) => p !== purposeName);
    broadcastState(`Removed PO purpose "${purposeName}"`, req.body?.actor || "Admin");
    return res.json({ ok: true, masters: db.masters });
  });
  app.patch("/api/masters/clients/:id/opening-balance", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin authentication is required to modify or lock client Opening Balance."
      });
    }
    const { id } = req.params;
    const client = db.masters.clients.find((c) => c.id === id);
    if (!client) {
      return res.status(404).json({ error: "Client not found." });
    }
    const actor = String(req.body?.actor || "Super Admin").trim() || "Super Admin";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (req.body?.lockOnly === true) {
      const nextLocked = req.body?.lock !== false;
      client.openingBalanceLocked = nextLocked;
      if (nextLocked) {
        client.openingBalanceLockedBy = actor;
        client.openingBalanceLockedAt = nowIso;
      }
      broadcastState(
        `${nextLocked ? "Locked" : "Unlocked"} Opening Balance for ${client.name}`,
        actor
      );
      return res.json({ ok: true, client });
    }
    const rawAmount = req.body?.openingBalance;
    const openingBalance = Number(rawAmount);
    if (rawAmount === "" || rawAmount === null || rawAmount === void 0 || !Number.isFinite(openingBalance)) {
      return res.status(400).json({ error: "Valid numeric Opening Balance amount is required." });
    }
    const openingBalanceDate = String(req.body?.openingBalanceDate || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(openingBalanceDate)) {
      return res.status(400).json({ error: "Valid Opening Balance Date (YYYY-MM-DD) is required." });
    }
    const shouldLock = req.body?.lock !== false;
    client.openingBalanceAsOn010426 = Math.round(openingBalance * 100) / 100;
    client.openingBalanceDate = openingBalanceDate;
    client.openingBalanceLocked = shouldLock;
    if (shouldLock) {
      client.openingBalanceLockedBy = actor;
      client.openingBalanceLockedAt = nowIso;
    }
    client.openingBalanceUpdatedBy = actor;
    client.openingBalanceUpdatedAt = nowIso;
    broadcastState(
      `Updated & ${shouldLock ? "locked" : "unlocked"} Opening Balance for ${client.name} to Rs ${client.openingBalanceAsOn010426.toLocaleString("en-IN")} as on ${openingBalanceDate}`,
      actor
    );
    return res.json({ ok: true, client });
  });
  app.put("/api/masters/landlords/:id", (req, res) => {
    const { id } = req.params;
    const landlord = db.masters.landlords.find((l) => l.id === id);
    if (!landlord) {
      return res.status(404).json({ error: "Landlord not found." });
    }
    const payload = req.body || {};
    if (payload.name !== void 0) {
      const nextName = String(payload.name).trim();
      if (nextName) landlord.name = nextName;
    }
    if (payload.officeFileNo !== void 0) {
      landlord.officeFileNo = String(payload.officeFileNo).trim();
    }
    if (payload.contactNo !== void 0) {
      landlord.contactNo = String(payload.contactNo).trim();
    }
    if (payload.email !== void 0) {
      landlord.email = String(payload.email).trim() || void 0;
    }
    if (payload.address !== void 0) {
      landlord.address = String(payload.address).trim() || void 0;
    }
    for (const site of db.inventory) {
      if (site.landlordId === landlord.id) {
        site.landlordName = landlord.name;
      }
    }
    broadcastState(`Updated landlord ${landlord.name}`, payload.actor || "Admin");
    return res.json({ ok: true, landlord, masters: db.masters });
  });
  app.post("/api/bookings", (req, res) => {
    const data = req.body;
    const isProposal = data.sourceType === "Proposal";
    const seq = db.bookings.length + 101;
    const booking = {
      id: `bkg-${Date.now()}`,
      bookingNo: isProposal ? `BNAS-PR-2026-${seq}` : `BNAS-BK-2026-${seq}`,
      sourceType: isProposal ? "Proposal" : "Booking",
      clientId: String(data.clientId || ""),
      clientName: String(data.clientName || ""),
      campaignId: String(data.campaignId || ""),
      campaignName: String(data.campaignName || ""),
      lineItems: Array.isArray(data.lineItems) ? data.lineItems.map((li) => {
        const site = db.inventory.find((s) => s.id === li.siteId);
        const isHired = (site?.ownership || "").toUpperCase() === "HIRED";
        const opt = li.mountingOption === "Mounting by Client" ? "Mounting by Client" : li.mountingOption === "Mounting Not Applicable" ? "Mounting Not Applicable" : li.mountingOption === "Flex Printing" ? "Flex Printing" : "Mounting Execution";
        const isFlexPrint = opt === "Flex Printing" || li.revenueHead === "2. Flex Printing";
        return {
          ...li,
          mountingOption: opt,
          hiredPoRate: isHired && Number(li.hiredPoRate) > 0 ? Number(li.hiredPoRate) : void 0,
          flexPrintPoRate: isFlexPrint && Number(li.flexPrintPoRate) > 0 ? Number(li.flexPrintPoRate) : void 0
        };
      }) : [],
      applyGst18: Boolean(data.applyGst18 ?? true),
      subtotal: Number(data.subtotal || 0),
      gstAmount: Number(data.gstAmount || 0),
      totalAmount: Number(data.totalAmount || 0),
      status: data.status === "Confirmed" ? "Confirmed" : "Draft",
      billingMode: data.billingMode || "PO by Client",
      attachedDetailsName: data.attachedDetailsName,
      attachedDetailsDataUrl: data.attachedDetailsDataUrl,
      billingAdviceNotes: String(data.billingAdviceNotes || ""),
      billingStatus: "Pending Billing",
      remarks: String(data.remarks || ""),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      createdBy: String(data.createdBy || "Marketing User")
    };
    if (booking.status === "Confirmed") {
      for (const li of booking.lineItems) {
        if (li.revenueHead === "1. Display") {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site) site.status = "Booked";
        }
      }
    }
    db.bookings.unshift(booking);
    broadcastState(
      `${booking.sourceType} ${booking.bookingNo} ${booking.status}`,
      booking.createdBy
    );
    return res.json(booking);
  });
  app.put("/api/bookings/:id", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin authorisation is required to modify confirmed bookings/proposals with date."
      });
    }
    const idx = db.bookings.findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Booking not found." });
    const existing = db.bookings[idx];
    const updated = {
      ...existing,
      ...req.body.booking,
      id: existing.id,
      modifiedDate: req.body.modifiedDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      modifiedBy: req.body.modifiedBy || "Super Admin"
    };
    db.bookings[idx] = updated;
    for (const li of updated.lineItems || []) {
      const site = db.inventory.find((s) => s.id === li.siteId);
      const isHired = (site?.ownership || "").toUpperCase() === "HIRED";
      const opt = li.mountingOption === "Mounting by Client" ? "Mounting by Client" : li.mountingOption === "Mounting Not Applicable" ? "Mounting Not Applicable" : li.mountingOption === "Flex Printing" ? "Flex Printing" : "Mounting Execution";
      const isFlexPrint = opt === "Flex Printing" || li.revenueHead === "2. Flex Printing";
      li.mountingOption = opt;
      li.hiredPoRate = isHired && Number(li.hiredPoRate) > 0 ? Number(li.hiredPoRate) : void 0;
      li.flexPrintPoRate = isFlexPrint && Number(li.flexPrintPoRate) > 0 ? Number(li.flexPrintPoRate) : void 0;
      const linkedJob = db.mountingJobs.find(
        (j) => j.bookingId === updated.id && j.lineItemId === li.id
      );
      if (linkedJob) {
        linkedJob.mountingOption = opt;
        if (opt === "Mounting by Client" || opt === "Mounting Not Applicable") {
          linkedJob.workerId = void 0;
          linkedJob.workerName = void 0;
          linkedJob.ratePerSqFt = void 0;
          linkedJob.jobAmount = 0;
          linkedJob.poNumber = void 0;
          if (linkedJob.status === "Worker Assigned") {
            linkedJob.status = "Queued for Execution";
          }
        }
      }
    }
    broadcastState(`Modified ${updated.bookingNo}`, updated.modifiedBy);
    return res.json(updated);
  });
  app.patch("/api/bookings/:id/confirm", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    if (booking.status === "Cancelled") {
      return res.status(400).json({ error: "Cancelled bookings cannot be confirmed." });
    }
    booking.status = "Confirmed";
    for (const li of booking.lineItems) {
      if (li.revenueHead === "1. Display") {
        const site = db.inventory.find((s) => s.id === li.siteId);
        if (site) site.status = "Booked";
      }
    }
    broadcastState(`Confirmed ${booking.bookingNo} to Operations`, req.body.actor || "Marketing");
    return res.json(booking);
  });
  app.post("/api/bookings/:id/extend", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    if (booking.status !== "Confirmed" && booking.status !== "Sent to Execution") {
      return res.status(400).json({
        error: "Only Confirmed / Sent to Execution bookings can be extended."
      });
    }
    const calcDays = (from, to) => {
      if (!from || !to) return 0;
      const d1 = new Date(from);
      const d2 = new Date(to);
      if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
      const diff = Math.round((d2.getTime() - d1.getTime()) / (1e3 * 60 * 60 * 24)) + 1;
      return diff > 0 ? diff : 0;
    };
    const sanitizeAndComputeLine = (li) => {
      const site = db.inventory.find((s) => s.id === li.siteId);
      const isHired = (site?.ownership || "").toUpperCase() === "HIRED";
      const opt = li.mountingOption === "Mounting by Client" ? "Mounting by Client" : li.mountingOption === "Mounting Not Applicable" ? "Mounting Not Applicable" : li.mountingOption === "Flex Printing" ? "Flex Printing" : "Mounting Execution";
      const isFlexPrint = opt === "Flex Printing" || li.revenueHead === "2. Flex Printing";
      const isDisplay = li.revenueHead === "1. Display" || li.revenueHead === "Not Applicable" && Boolean(li.periodFrom);
      const days = isDisplay ? calcDays(li.periodFrom, li.periodTo) : Number(li.daysOfBooking || 0);
      let monthlyRate30 = Number(li.monthlyRate30Days || 0);
      if (isDisplay) {
        if (li.rateBasis === "Monthly (30 Days)") {
          monthlyRate30 = li.totalSqFt * li.rate;
        } else if (li.rateBasis === "Yearly") {
          monthlyRate30 = Math.round(li.totalSqFt * li.rate / 12);
        } else if (li.rateBasis === "Per Day") {
          monthlyRate30 = li.totalSqFt * li.rate * 30;
        } else {
          monthlyRate30 = li.totalSqFt * li.rate;
        }
      }
      let autoAmount = 0;
      if (!isDisplay) {
        autoAmount = Math.round(li.totalSqFt * li.rate);
      } else if (li.rateBasis === "Per Day") {
        autoAmount = Math.round(li.totalSqFt * li.rate * (days || 1));
      } else if (li.rateBasis === "Per Sq Ft") {
        autoAmount = Math.round(li.totalSqFt * li.rate);
      } else {
        autoAmount = Math.round(monthlyRate30 / 30 * (days || 30));
      }
      const finalAmount = li.isManualAmount ? Math.round(Number(li.amount || 0)) : autoAmount;
      if (isDisplay && li.isManualAmount) {
        const effectiveDays = days > 0 ? days : 30;
        monthlyRate30 = Math.round(finalAmount / effectiveDays * 30);
      }
      return {
        ...li,
        mountingOption: opt,
        daysOfBooking: days,
        monthlyRate30Days: monthlyRate30,
        amount: finalAmount,
        hiredPoRate: isHired && Number(li.hiredPoRate) > 0 ? Number(li.hiredPoRate) : void 0,
        flexPrintPoRate: isFlexPrint && Number(li.flexPrintPoRate) > 0 ? Number(li.flexPrintPoRate) : void 0
      };
    };
    const extensionRemarks = String(req.body?.extensionRemarks || "").trim();
    const actor = String(req.body?.actor || "Marketing");
    const preExtensionItems = booking.lineItems.map((li) => ({ ...li }));
    const preExtensionSubtotal = booking.subtotal;
    const preExtensionGst = booking.gstAmount;
    const preExtensionTotal = booking.totalAmount;
    if (Array.isArray(req.body?.lineItems)) {
      const incoming = req.body.lineItems;
      if (incoming.length === 0) {
        return res.status(400).json({
          error: "Booking extension must have at least one active site line item. Use Cancel Booking to cancel all sites."
        });
      }
      for (const li of incoming) {
        if (li.periodFrom && li.periodTo && li.periodTo < li.periodFrom) {
          return res.status(400).json({
            error: `Extended end date (${li.periodTo}) cannot be earlier than start date (${li.periodFrom}) for ${li.siteCode}.`
          });
        }
      }
      const previousItems = booking.lineItems;
      const sanitized = incoming.map(sanitizeAndComputeLine);
      const nextItemIds = new Set(sanitized.map((li) => li.id));
      for (const oldLi of previousItems) {
        if (!nextItemIds.has(oldLi.id)) {
          const wasDisplay = oldLi.revenueHead === "1. Display" || oldLi.revenueHead === "Not Applicable" && Boolean(oldLi.periodFrom);
          if (wasDisplay) {
            const stillInNext = sanitized.some(
              (n) => n.siteId === oldLi.siteId && (n.revenueHead === "1. Display" || n.revenueHead === "Not Applicable" && Boolean(n.periodFrom))
            );
            const stillBookedElsewhere = db.bookings.some(
              (other) => other.id !== booking.id && (other.status === "Confirmed" || other.status === "Sent to Execution") && other.lineItems.some(
                (oli) => oli.siteId === oldLi.siteId && (oli.revenueHead === "1. Display" || oli.revenueHead === "Not Applicable" && Boolean(oli.periodFrom))
              )
            );
            if (!stillInNext && !stillBookedElsewhere) {
              const site = db.inventory.find((s) => s.id === oldLi.siteId);
              if (site) {
                site.status = site.inventoryStatus === "Inactive" ? "Blocked" : "Available";
              }
            }
          }
          db.mountingJobs = db.mountingJobs.filter(
            (j) => !(j.bookingId === booking.id && j.lineItemId === oldLi.id && j.status !== "Mounted")
          );
        }
      }
      for (const li of sanitized) {
        if (li.revenueHead === "1. Display" || li.revenueHead === "Not Applicable" && Boolean(li.periodFrom)) {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site && site.inventoryStatus !== "Inactive") {
            site.status = "Booked";
          }
        }
        const linkedJob = db.mountingJobs.find(
          (j) => j.bookingId === booking.id && j.lineItemId === li.id
        );
        if (linkedJob) {
          linkedJob.mountingOption = li.mountingOption;
        }
      }
      booking.lineItems = sanitized;
      if (req.body.applyGst18 !== void 0) {
        booking.applyGst18 = Boolean(req.body.applyGst18);
      }
      if (req.body.remarks !== void 0) {
        booking.remarks = String(req.body.remarks || "");
      }
      if (req.body.billingAdviceNotes !== void 0) {
        booking.billingAdviceNotes = String(req.body.billingAdviceNotes || "");
      }
      if (req.body.billingMode) {
        booking.billingMode = req.body.billingMode;
      }
    } else {
      const updates = Array.isArray(req.body?.lineItemUpdates) ? req.body.lineItemUpdates : [];
      const globalNewPeriodTo = req.body?.newPeriodTo ? String(req.body.newPeriodTo).trim() : "";
      for (let i = 0; i < booking.lineItems.length; i++) {
        const li = booking.lineItems[i];
        const upd = updates.find((u) => u.id === li.id);
        const nextPeriodTo = (upd?.periodTo || globalNewPeriodTo || "").trim();
        if (!nextPeriodTo || !li.periodFrom) continue;
        if (nextPeriodTo < li.periodFrom) {
          return res.status(400).json({
            error: `Extended end date (${nextPeriodTo}) cannot be earlier than start date (${li.periodFrom}) for ${li.siteCode}.`
          });
        }
        li.periodTo = nextPeriodTo;
        if (upd?.isManualAmount && typeof upd.amount === "number") {
          li.isManualAmount = true;
          li.amount = Math.round(upd.amount);
        } else if (li.revenueHead === "1. Display") {
          li.isManualAmount = false;
        }
        booking.lineItems[i] = sanitizeAndComputeLine(li);
        if (li.revenueHead === "1. Display") {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site && site.inventoryStatus !== "Inactive") {
            site.status = "Booked";
          }
        }
      }
    }
    let maxPeriodTo = "";
    for (const li of booking.lineItems) {
      if (li.periodTo && (!maxPeriodTo || li.periodTo > maxPeriodTo)) {
        maxPeriodTo = li.periodTo;
      }
    }
    booking.previousConfirmedSubtotal = preExtensionSubtotal;
    booking.previousConfirmedGstAmount = preExtensionGst;
    booking.previousConfirmedAmount = preExtensionTotal;
    const subtotal = booking.lineItems.reduce((sum, li) => sum + Number(li.amount || 0), 0);
    const gstAmount = booking.applyGst18 ? Math.round(subtotal * 0.18) : 0;
    booking.subtotal = subtotal;
    booking.gstAmount = gstAmount;
    booking.totalAmount = subtotal + gstAmount;
    const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    booking.extendedDate = todayIso;
    if (maxPeriodTo) booking.extendedTo = maxPeriodTo;
    if (extensionRemarks) booking.extensionRemarks = extensionRemarks;
    booking.extensionCount = (booking.extensionCount || 0) + 1;
    const prevById = new Map(preExtensionItems.map((li) => [li.id, li]));
    const nextById = new Map(booking.lineItems.map((li) => [li.id, li]));
    const lineChanges = [];
    for (const li of booking.lineItems) {
      const oldLi = prevById.get(li.id);
      if (!oldLi) {
        lineChanges.push({
          siteCode: li.siteCode,
          changeType: "Added",
          previousPeriod: "\u2014",
          extendedPeriod: li.periodFrom ? `${li.periodFrom} \u2192 ${li.periodTo}` : "Job Only",
          previousAmount: 0,
          newAmount: li.amount,
          diffAmount: li.amount
        });
      } else {
        const prevP = oldLi.periodFrom ? `${oldLi.periodFrom} \u2192 ${oldLi.periodTo}` : "Job Only";
        const nextP = li.periodFrom ? `${li.periodFrom} \u2192 ${li.periodTo}` : "Job Only";
        const changed = prevP !== nextP || oldLi.amount !== li.amount;
        lineChanges.push({
          siteCode: li.siteCode,
          changeType: changed ? "Extended" : "Unchanged",
          previousPeriod: prevP,
          extendedPeriod: nextP,
          previousAmount: oldLi.amount,
          newAmount: li.amount,
          diffAmount: li.amount - oldLi.amount
        });
      }
    }
    for (const oldLi of preExtensionItems) {
      if (!nextById.has(oldLi.id)) {
        lineChanges.push({
          siteCode: oldLi.siteCode,
          changeType: "Removed",
          previousPeriod: oldLi.periodFrom ? `${oldLi.periodFrom} \u2192 ${oldLi.periodTo}` : "Job Only",
          extendedPeriod: "Removed",
          previousAmount: oldLi.amount,
          newAmount: 0,
          diffAmount: -oldLi.amount
        });
      }
    }
    let prevMinFrom = "";
    let prevMaxTo = "";
    for (const oldLi of preExtensionItems) {
      if (oldLi.periodFrom && (!prevMinFrom || oldLi.periodFrom < prevMinFrom)) {
        prevMinFrom = oldLi.periodFrom;
      }
      if (oldLi.periodTo && (!prevMaxTo || oldLi.periodTo > prevMaxTo)) {
        prevMaxTo = oldLi.periodTo;
      }
    }
    const snapshot = {
      extensionNo: booking.extensionCount,
      extendedDate: todayIso,
      extendedBy: actor,
      previousPeriodFrom: prevMinFrom || void 0,
      previousPeriodTo: prevMaxTo || void 0,
      extendedPeriodTo: maxPeriodTo || prevMaxTo || todayIso,
      previousSiteCodes: preExtensionItems.map((li) => li.siteCode),
      newSiteCodes: booking.lineItems.map((li) => li.siteCode),
      addedSiteCodes: booking.lineItems.filter((li) => !prevById.has(li.id)).map((li) => li.siteCode),
      removedSiteCodes: preExtensionItems.filter((oldLi) => !nextById.has(oldLi.id)).map((oldLi) => oldLi.siteCode),
      previousSubtotal: preExtensionSubtotal,
      previousGstAmount: preExtensionGst,
      previousTotalAmount: preExtensionTotal,
      newSubtotal: subtotal,
      newGstAmount: gstAmount,
      newTotalAmount: booking.totalAmount,
      netDifferenceAmount: booking.totalAmount - preExtensionTotal,
      extensionRemarks: extensionRemarks || void 0,
      lineChanges
    };
    booking.extensionHistory = [...booking.extensionHistory || [], snapshot];
    broadcastState(
      `Extended ${booking.bookingNo}${maxPeriodTo ? ` to ${maxPeriodTo}` : ""}`,
      actor
    );
    return res.json(booking);
  });
  app.post("/api/bookings/:id/cancel", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    if (booking.status === "Cancelled") {
      return res.status(400).json({ error: "Booking is already cancelled." });
    }
    if (booking.status !== "Confirmed" && booking.status !== "Sent to Execution") {
      return res.status(400).json({
        error: "Only Confirmed / Sent to Execution bookings can be cancelled."
      });
    }
    const reason = String(req.body?.reason || "").trim();
    if (!reason) {
      return res.status(400).json({ error: "Cancellation reason is required." });
    }
    const actor = String(req.body?.actor || "Marketing");
    booking.status = "Cancelled";
    booking.cancelledDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    booking.cancelledBy = actor;
    booking.cancellationReason = reason;
    for (const li of booking.lineItems) {
      if (li.revenueHead === "1. Display") {
        const stillBookedElsewhere = db.bookings.some(
          (other) => other.id !== booking.id && (other.status === "Confirmed" || other.status === "Sent to Execution") && other.lineItems.some(
            (oli) => oli.siteId === li.siteId && oli.revenueHead === "1. Display"
          )
        );
        if (!stillBookedElsewhere) {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site) {
            site.status = site.inventoryStatus === "Inactive" ? "Blocked" : "Available";
          }
        }
      }
      li.mountingStatus = "Pending";
    }
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && j.status !== "Mounted")
    );
    broadcastState(`Cancelled ${booking.bookingNo} (${reason})`, actor);
    return res.json(booking);
  });
  app.patch("/api/bookings/:id/billing-advice", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    if (req.body.billingMode) booking.billingMode = req.body.billingMode;
    if (req.body.billingAdviceNotes !== void 0) booking.billingAdviceNotes = req.body.billingAdviceNotes;
    if (req.body.attachedDetailsName) booking.attachedDetailsName = req.body.attachedDetailsName;
    if (req.body.attachedDetailsDataUrl) booking.attachedDetailsDataUrl = req.body.attachedDetailsDataUrl;
    if (req.body.billingStatus) booking.billingStatus = req.body.billingStatus;
    broadcastState(`Updated Billing Advice for ${booking.bookingNo}`, req.body.actor || "Team");
    return res.json(booking);
  });
  app.post("/api/bookings/:id/assign-mounting", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const { lineItemId, remarks, actor } = req.body;
    const li = booking.lineItems.find((item) => item.id === lineItemId) || booking.lineItems[0];
    if (!li) return res.status(400).json({ error: "No line item found." });
    li.mountingReassignRemarks = String(remarks || "Re-assigned for Flex Mounting");
    li.mountingStatus = "Confirmed for Execution";
    const existingJob = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.siteId === li.siteId
    );
    if (existingJob) {
      existingJob.mountingOption = li.mountingOption || existingJob.mountingOption || "Mounting Execution";
      existingJob.marketingRemarks = li.mountingReassignRemarks;
      existingJob.status = "Remounting Required";
      existingJob.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    } else {
      db.mountingJobs.unshift({
        id: `job-${Date.now()}`,
        bookingId: booking.id,
        bookingNo: booking.bookingNo,
        lineItemId: li.id,
        siteId: li.siteId,
        siteCode: li.siteCode,
        siteLocation: li.siteLocation,
        clientName: booking.clientName,
        campaignName: booking.campaignName,
        totalSqFt: li.totalSqFt,
        mountingOption: li.mountingOption || "Mounting Execution",
        marketingRemarks: li.mountingReassignRemarks,
        status: "Queued for Execution",
        scheduledDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        flexReceivedStatus: "Pending Print",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    broadcastState(`Assigned mounting job on ${li.siteCode}`, actor || "Marketing");
    return res.json({ ok: true });
  });
  const isLineItemExecutionConfirmed = (li) => li.mountingStatus === "Confirmed for Execution" || li.mountingStatus === "Assigned to Worker" || li.mountingStatus === "Completed";
  const UNDO_WINDOW_MS = 30 * 60 * 1e3;
  const isLineItemWithin30MinUndo = (li, linkedJob) => {
    const rawTs = li.executionConfirmedAt || linkedJob?.updatedAt || (li.executionConfirmedDate ? `${li.executionConfirmedDate}T00:00:00` : "");
    if (!rawTs) return false;
    const ts = new Date(rawTs).getTime();
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts <= UNDO_WINDOW_MS;
  };
  app.post("/api/operations/confirm-execution/:bookingId", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const actor = String(req.body?.actor || "Operations").trim() || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const todayIso = nowIso.slice(0, 10);
    const explicitBranch = req.body?.mountingBranch && MOUNTING_BRANCH_PARTS.includes(req.body.mountingBranch) ? req.body.mountingBranch : void 0;
    booking.status = "Sent to Execution";
    const createdJobs = [];
    for (const li of booking.lineItems) {
      if (li.mountingStatus === "Confirm Later") {
        li.issueSolvedBy = actor;
        li.issueSolvedDate = todayIso;
      }
      li.mountingStatus = "Confirmed for Execution";
      li.executionConfirmedBy = li.executionConfirmedBy || actor;
      li.executionConfirmedDate = li.executionConfirmedDate || todayIso;
      li.executionConfirmedAt = li.executionConfirmedAt || nowIso;
      const existingReceipt = (db.flexReceipts || []).find(
        (r) => r.bookingId === booking.id && r.lineItemId === li.id
      ) || (db.flexReceipts || []).find(
        (r) => r.bookingId === booking.id && !r.lineItemId && !r.mountingJobId && r.siteId === li.siteId
      );
      const existingJob = db.mountingJobs.find(
        (j) => j.bookingId === booking.id && j.lineItemId === li.id
      ) || db.mountingJobs.find(
        (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === li.siteId
      );
      if (existingJob) {
        existingJob.confirmedBy = existingJob.confirmedBy || actor;
        if (explicitBranch) {
          existingJob.mountingBranch = explicitBranch;
          existingJob.branchAssignedBy = actor;
          existingJob.branchAssignedAt = nowIso;
        }
        if (existingReceipt && !existingJob.flexReceiptNo) {
          existingJob.flexReceiptId = existingReceipt.id;
          existingJob.flexReceiptNo = existingReceipt.receiptNo;
          existingJob.flexReceivedDate = existingReceipt.receivedDate;
          existingJob.flexDespatchDate = existingReceipt.despatchDate;
          existingJob.flexReceivedStatus = existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received";
          existingReceipt.mountingJobId = existingJob.id;
          existingReceipt.movedToMountingJob = true;
        }
      } else if (explicitBranch) {
        const job = {
          id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          bookingId: booking.id,
          bookingNo: booking.bookingNo,
          lineItemId: li.id,
          siteId: li.siteId,
          siteCode: li.siteCode,
          siteLocation: li.siteLocation,
          clientName: booking.clientName,
          campaignName: booking.campaignName,
          totalSqFt: li.totalSqFt,
          mountingOption: li.mountingOption || "Mounting Execution",
          mountingBranch: explicitBranch,
          branchAssignedBy: actor,
          branchAssignedAt: nowIso,
          marketingRemarks: li.mountingReassignRemarks || booking.remarks || "Standard execution",
          status: "Queued for Execution",
          scheduledDate: li.periodFrom || todayIso,
          flexReceivedDate: existingReceipt?.receivedDate,
          flexReceivedStatus: existingReceipt ? existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received" : "Pending Print",
          flexReceiptId: existingReceipt?.id,
          flexReceiptNo: existingReceipt?.receiptNo,
          flexDespatchDate: existingReceipt?.despatchDate,
          confirmedBy: actor,
          updatedAt: nowIso
        };
        db.mountingJobs.unshift(job);
        createdJobs.push(job);
        if (existingReceipt) {
          existingReceipt.mountingJobId = job.id;
          existingReceipt.movedToMountingJob = true;
          existingReceipt.movedToMountingJobAt = nowIso;
          existingReceipt.movedToMountingJobBy = actor;
        }
      }
    }
    broadcastState(
      explicitBranch ? `Confirmed ${booking.bookingNo} and assigned to ${explicitBranch}` : `Confirmed ${booking.bookingNo} for branch assignment`,
      actor
    );
    return res.json({ booking, createdJobs });
  });
  app.post("/api/operations/confirm-execution/:bookingId/site/:lineItemId", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: "Site line item not found." });
    const actor = String(req.body?.actor || "Operations").trim() || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const todayIso = nowIso.slice(0, 10);
    const explicitBranch = req.body?.mountingBranch && MOUNTING_BRANCH_PARTS.includes(req.body.mountingBranch) ? req.body.mountingBranch : void 0;
    const solvedHold = li.mountingStatus === "Confirm Later" || Boolean(req.body?.solveIssue);
    if (solvedHold && li.confirmLaterReason) {
      li.issueSolvedBy = actor;
      li.issueSolvedDate = todayIso;
    }
    li.mountingStatus = "Confirmed for Execution";
    li.executionConfirmedBy = actor;
    li.executionConfirmedDate = todayIso;
    li.executionConfirmedAt = nowIso;
    const existingReceipt = (db.flexReceipts || []).find(
      (r) => r.bookingId === booking.id && r.lineItemId === li.id
    ) || (db.flexReceipts || []).find(
      (r) => r.bookingId === booking.id && !r.lineItemId && !r.mountingJobId && r.siteId === li.siteId
    );
    let job = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.lineItemId === li.id
    ) || db.mountingJobs.find(
      (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === li.siteId
    );
    if (job) {
      job.confirmedBy = actor;
      if (explicitBranch) {
        job.mountingBranch = explicitBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (existingReceipt && !job.flexReceiptNo) {
        job.flexReceiptId = existingReceipt.id;
        job.flexReceiptNo = existingReceipt.receiptNo;
        job.flexReceivedDate = existingReceipt.receivedDate;
        job.flexDespatchDate = existingReceipt.despatchDate;
        job.flexReceivedStatus = existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received";
        existingReceipt.mountingJobId = job.id;
        existingReceipt.movedToMountingJob = true;
      }
    } else if (explicitBranch) {
      job = {
        id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        bookingId: booking.id,
        bookingNo: booking.bookingNo,
        lineItemId: li.id,
        siteId: li.siteId,
        siteCode: li.siteCode,
        siteLocation: li.siteLocation,
        clientName: booking.clientName,
        campaignName: booking.campaignName,
        totalSqFt: li.totalSqFt,
        mountingOption: li.mountingOption || "Mounting Execution",
        mountingBranch: explicitBranch,
        branchAssignedBy: actor,
        branchAssignedAt: nowIso,
        marketingRemarks: li.mountingReassignRemarks || booking.remarks || "Standard execution",
        status: "Queued for Execution",
        scheduledDate: li.periodFrom || todayIso,
        flexReceivedDate: existingReceipt?.receivedDate,
        flexReceivedStatus: existingReceipt ? existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received" : "Pending Print",
        flexReceiptId: existingReceipt?.id,
        flexReceiptNo: existingReceipt?.receiptNo,
        flexDespatchDate: existingReceipt?.despatchDate,
        confirmedBy: actor,
        updatedAt: nowIso
      };
      db.mountingJobs.unshift(job);
      if (existingReceipt) {
        existingReceipt.mountingJobId = job.id;
        existingReceipt.movedToMountingJob = true;
        existingReceipt.movedToMountingJobAt = nowIso;
        existingReceipt.movedToMountingJobBy = actor;
      }
    }
    const allConfirmed = booking.lineItems.every((item) => isLineItemExecutionConfirmed(item));
    if (allConfirmed) {
      booking.status = "Sent to Execution";
    }
    broadcastState(
      solvedHold ? `Solved issue & confirmed ${li.siteCode} (${booking.bookingNo}) for branch assignment` : `Confirmed ${li.siteCode} (${booking.bookingNo}) for branch assignment`,
      actor
    );
    return res.json({ booking, lineItem: li, job });
  });
  app.post("/api/operations/confirm-later/:bookingId/site/:lineItemId", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: "Site line item not found." });
    const linkedJob = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.lineItemId === li.id
    );
    const alreadyConfirmed = Boolean(linkedJob) || isLineItemExecutionConfirmed(li);
    if (alreadyConfirmed && !isLineItemWithin30MinUndo(li, linkedJob) && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "30-minute modification window has expired. Only Super Admin can modify an already-confirmed execution."
      });
    }
    const allowedReasons = [
      "Landlord Issue",
      "Payment to Landlord Issue",
      "Other Issue"
    ];
    const rawReason = String(req.body?.reason || "").trim();
    const reason = allowedReasons.includes(rawReason) ? rawReason : "Other Issue";
    const remarks = String(req.body?.remarks || "").trim();
    const actor = String(req.body?.actor || "Operations").trim() || "Operations";
    const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    li.mountingStatus = "Confirm Later";
    li.confirmLaterReason = reason;
    li.confirmLaterRemarks = remarks || void 0;
    li.confirmLaterBy = actor;
    li.confirmLaterDate = todayIso;
    li.executionConfirmedBy = void 0;
    li.executionConfirmedDate = void 0;
    li.executionConfirmedAt = void 0;
    li.issueSolvedBy = void 0;
    li.issueSolvedDate = void 0;
    const removedIds = new Set(
      db.mountingJobs.filter((j) => j.bookingId === booking.id && j.lineItemId === li.id).map((j) => j.id)
    );
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && j.lineItemId === li.id)
    );
    for (const r of db.flexReceipts || []) {
      if (r.mountingJobId && removedIds.has(r.mountingJobId)) {
        r.mountingJobId = void 0;
        r.movedToMountingJob = false;
      }
    }
    if (booking.status === "Sent to Execution") {
      booking.status = "Confirmed";
    }
    broadcastState(
      `Marked ${li.siteCode} (${booking.bookingNo}) as Confirm Later: ${reason}`,
      actor
    );
    return res.json({ booking, lineItem: li });
  });
  app.post("/api/operations/clear-confirm-later/:bookingId/site/:lineItemId", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: "Site line item not found." });
    const actor = String(req.body?.actor || "Operations").trim() || "Operations";
    li.mountingStatus = "Pending";
    li.confirmLaterReason = void 0;
    li.confirmLaterRemarks = void 0;
    li.confirmLaterBy = void 0;
    li.confirmLaterDate = void 0;
    li.issueSolvedBy = void 0;
    li.issueSolvedDate = void 0;
    broadcastState(`Cleared Confirm Later hold on ${li.siteCode} (${booking.bookingNo})`, actor);
    return res.json({ booking, lineItem: li });
  });
  app.post("/api/operations/undo-execution/:bookingId/site/:lineItemId", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: "Site line item not found." });
    const linkedJob = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.lineItemId === li.id
    );
    if (!isLineItemWithin30MinUndo(li, linkedJob) && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "30-minute undo window has expired. Only Super Admin can modify this execution confirmation."
      });
    }
    li.mountingStatus = "Pending";
    li.executionConfirmedBy = void 0;
    li.executionConfirmedDate = void 0;
    li.executionConfirmedAt = void 0;
    const removedIds = new Set(
      db.mountingJobs.filter((j) => j.bookingId === booking.id && j.lineItemId === li.id).map((j) => j.id)
    );
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && j.lineItemId === li.id)
    );
    for (const r of db.flexReceipts || []) {
      if (r.mountingJobId && removedIds.has(r.mountingJobId)) {
        r.mountingJobId = void 0;
        r.movedToMountingJob = false;
      }
    }
    const allConfirmed = booking.lineItems.every((item) => isLineItemExecutionConfirmed(item));
    if (!allConfirmed && booking.status === "Sent to Execution") {
      booking.status = "Confirmed";
    }
    broadcastState(
      `Undid execution confirmation for ${li.siteCode} (${booking.bookingNo})`,
      req.body?.actor || "Operations"
    );
    return res.json({ booking, lineItem: li });
  });
  app.post("/api/operations/undo-execution/:bookingId", (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    const hasExpiredSite = booking.lineItems.some((li) => {
      const linkedJob = db.mountingJobs.find(
        (j) => j.bookingId === booking.id && j.lineItemId === li.id
      );
      const isConfirmed = Boolean(linkedJob) || isLineItemExecutionConfirmed(li);
      return isConfirmed && !isLineItemWithin30MinUndo(li, linkedJob);
    });
    if (hasExpiredSite && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "30-minute undo window has expired on one or more sites. Super Admin authorisation is required."
      });
    }
    for (const li of booking.lineItems) {
      li.mountingStatus = "Pending";
      li.executionConfirmedBy = void 0;
      li.executionConfirmedDate = void 0;
      li.executionConfirmedAt = void 0;
    }
    const itemIds = new Set(booking.lineItems.map((li) => li.id));
    const removedIds = new Set(
      db.mountingJobs.filter((j) => j.bookingId === booking.id && (!j.lineItemId || itemIds.has(j.lineItemId))).map((j) => j.id)
    );
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && (!j.lineItemId || itemIds.has(j.lineItemId)))
    );
    for (const r of db.flexReceipts || []) {
      if (r.mountingJobId && removedIds.has(r.mountingJobId)) {
        r.mountingJobId = void 0;
        r.movedToMountingJob = false;
      }
    }
    booking.status = "Confirmed";
    broadcastState(
      `Undid execution confirmation for ${booking.bookingNo}`,
      req.body?.actor || "Operations"
    );
    return res.json({ booking });
  });
  app.patch("/api/operations/mounting-jobs/:id", (req, res) => {
    const job = db.mountingJobs.find((j) => j.id === req.params.id);
    if (!job) return res.status(404).json({ error: "Mounting job not found." });
    const actor = String(req.body?.actor || "Operations").trim() || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const requestedBranch = req.body?.mountingBranch;
    const isChangingFrozenBranch = Boolean(requestedBranch) && MOUNTING_BRANCH_PARTS.includes(requestedBranch) && isJobBranchConfirmedFrozen(job) && requestedBranch !== job.mountingBranch;
    if (isChangingFrozenBranch && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Execution branch is frozen once confirmed. Super Admin authentication is required to modify."
      });
    }
    const hasConfirmedBranchAfterRequest = isJobBranchConfirmedFrozen(job) || Boolean(requestedBranch && MOUNTING_BRANCH_PARTS.includes(requestedBranch));
    const isStartingMountingExecution = Boolean(
      req.body?.workerId || req.body?.ratePerSqFt !== void 0 || req.body?.jobAmount !== void 0 || req.body?.status && req.body.status !== "Queued for Execution"
    );
    if (isStartingMountingExecution && !hasConfirmedBranchAfterRequest) {
      return res.status(403).json({
        error: "Mounting Job cannot start before Execution Branch is confirmed and frozen in Assign Mounting Job."
      });
    }
    const effectiveBranchAfter = requestedBranch && MOUNTING_BRANCH_PARTS.includes(requestedBranch) ? requestedBranch : job.mountingBranch;
    const isAssigningWorkerExecution = Boolean(
      req.body?.workerId || req.body?.ratePerSqFt !== void 0 || req.body?.jobAmount !== void 0 || req.body?.status === "Worker Assigned"
    );
    if (isAssigningWorkerExecution && effectiveBranchAfter && effectiveBranchAfter !== GUWAHATI_HO_BRANCH) {
      return res.status(403).json({
        error: "Mounting Execution (Worker Assignment & Work Order) is allowed ONLY for Sent to Guwahati HO FOR MOUNTING. Other branches track Flex Despatched Date, Flex Received Date & First Mounting Photo Date only."
      });
    }
    const isModifyingFrozenWorkerFields = Boolean(
      (job.workerFrozen || job.poNumber) && !req.body?.unfreezeWorker && (req.body?.workerId !== void 0 && req.body.workerId !== job.workerId || req.body?.workerName !== void 0 && req.body.workerName !== job.workerName || req.body?.executionMode !== void 0 && req.body.executionMode !== job.executionMode || req.body?.isFixedRate !== void 0 && Boolean(req.body.isFixedRate) !== Boolean(job.isFixedRate) || req.body?.ratePerSqFt !== void 0 && Number(req.body.ratePerSqFt) !== Number(job.ratePerSqFt || 0) || req.body?.jobAmount !== void 0 && Number(req.body.jobAmount) !== Number(job.jobAmount || 0))
    );
    if (isModifyingFrozenWorkerFields && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: job.poNumber ? `Work Order (${job.poNumber}) is already issued. Admin authentication is required to modify.` : "Worker assignment & fixed rate are frozen. Super Admin authentication is required to unlock or modify."
      });
    }
    if (req.body?.unfreezeWorker && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin authentication is required to unlock a frozen worker assignment."
      });
    }
    const noWorkOrder = job.mountingOption === "Mounting by Client" || job.mountingOption === "Mounting Not Applicable";
    if (noWorkOrder) {
      const {
        status,
        flexReceivedStatus,
        flexReceivedDate,
        flexDespatchDate,
        mountingBranch,
        branchAssignmentRemarks,
        scheduledDate,
        executionMode
      } = req.body || {};
      if (status && status !== "Worker Assigned") job.status = status;
      if (executionMode === "Direct from HO" || executionMode === "Despatched to Worker") {
        job.executionMode = executionMode;
      }
      if (flexReceivedStatus) job.flexReceivedStatus = flexReceivedStatus;
      if (typeof flexReceivedDate === "string") {
        job.flexReceivedDate = flexReceivedDate || void 0;
        if (flexReceivedDate && job.flexReceivedStatus === "Pending Print") {
          job.flexReceivedStatus = "Flex Received";
        }
      }
      if (typeof flexDespatchDate === "string") {
        job.flexDespatchDate = flexDespatchDate || void 0;
        if (flexDespatchDate) {
          job.flexReceivedStatus = "Dispatched to Site";
        }
      }
      if (scheduledDate) job.scheduledDate = scheduledDate;
      if (mountingBranch && MOUNTING_BRANCH_PARTS.includes(mountingBranch)) {
        job.mountingBranch = mountingBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (typeof branchAssignmentRemarks === "string") {
        job.branchAssignmentRemarks = branchAssignmentRemarks.trim() || void 0;
      }
      job.workerId = void 0;
      job.workerName = void 0;
      job.workerFrozen = false;
      job.workerFrozenBy = void 0;
      job.workerFrozenAt = void 0;
      job.isFixedRate = false;
      job.ratePerSqFt = void 0;
      job.jobAmount = 0;
      job.poNumber = void 0;
      job.updatedAt = nowIso;
    } else {
      const nextBranch = req.body?.mountingBranch;
      const cleanBody = { ...req.body || {} };
      delete cleanBody.actor;
      delete cleanBody.superAdminId;
      delete cleanBody.superAdminPassword;
      delete cleanBody.mountingBranch;
      delete cleanBody.branchAssignedBy;
      delete cleanBody.branchAssignedAt;
      delete cleanBody.freezeWorker;
      delete cleanBody.unfreezeWorker;
      delete cleanBody.workerFrozen;
      delete cleanBody.workerFrozenBy;
      delete cleanBody.workerFrozenAt;
      Object.assign(job, cleanBody, { updatedAt: nowIso });
      if (req.body?.unfreezeWorker) {
        job.workerFrozen = false;
        job.workerFrozenBy = void 0;
        job.workerFrozenAt = void 0;
      } else if (req.body?.freezeWorker) {
        if (!job.workerId && !job.workerName) {
          return res.status(400).json({
            error: "Select a Worker from Master before freezing worker assignment."
          });
        }
        job.workerFrozen = true;
        job.workerFrozenBy = actor;
        job.workerFrozenAt = nowIso;
        if (job.status === "Queued for Execution") {
          job.status = "Worker Assigned";
        }
      }
      if (typeof req.body?.flexReceivedDate === "string") {
        job.flexReceivedDate = req.body.flexReceivedDate || void 0;
        if (req.body.flexReceivedDate && job.flexReceivedStatus === "Pending Print") {
          job.flexReceivedStatus = "Flex Received";
        }
      }
      if (typeof req.body?.flexDespatchDate === "string") {
        job.flexDespatchDate = req.body.flexDespatchDate || void 0;
        if (req.body.flexDespatchDate) {
          job.flexReceivedStatus = "Dispatched to Site";
        }
      }
      if (nextBranch && MOUNTING_BRANCH_PARTS.includes(nextBranch)) {
        job.mountingBranch = nextBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (typeof req.body?.branchAssignmentRemarks === "string") {
        job.branchAssignmentRemarks = req.body.branchAssignmentRemarks.trim() || void 0;
      }
    }
    if (job.flexReceiptId) {
      const linkedReceipt = (db.flexReceipts || []).find((r) => r.id === job.flexReceiptId);
      if (linkedReceipt) {
        if (typeof req.body?.flexReceivedDate === "string" && req.body.flexReceivedDate) {
          linkedReceipt.receivedDate = req.body.flexReceivedDate;
        }
        if (typeof req.body?.flexDespatchDate === "string" && req.body.flexDespatchDate) {
          linkedReceipt.despatchDate = req.body.flexDespatchDate;
          linkedReceipt.despatchStatus = "Dispatched to Worker";
        }
        linkedReceipt.updatedAt = nowIso;
      }
    }
    broadcastState(`Updated mounting job ${job.siteCode}`, actor);
    return res.json(job);
  });
  app.post("/api/operations/mounting-jobs/:id/unassign-branch", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin authentication is required to unlock or unassign a confirmed execution branch."
      });
    }
    const idx = db.mountingJobs.findIndex((j) => j.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Mounting job not found." });
    const job = db.mountingJobs[idx];
    const actor = String(req.body?.actor || "Super Admin").trim() || "Super Admin";
    const remarks = String(req.body?.remarks || "").trim();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (!job.flexReceiptId && !job.poNumber && !job.workerId) {
      db.mountingJobs.splice(idx, 1);
      for (const r of db.flexReceipts || []) {
        if (r.mountingJobId === job.id) {
          r.mountingJobId = void 0;
          r.movedToMountingJob = false;
        }
      }
    } else {
      job.mountingBranch = void 0;
      job.branchAssignedBy = void 0;
      job.branchAssignedAt = void 0;
      if (remarks) {
        job.branchAssignmentRemarks = remarks;
      }
      if (job.status === "Worker Assigned" && !job.poNumber) {
        job.workerId = void 0;
        job.workerName = void 0;
        job.ratePerSqFt = void 0;
        job.jobAmount = void 0;
        job.status = "Queued for Execution";
      }
      job.updatedAt = nowIso;
    }
    const bkg = db.bookings.find((b) => b.id === job.bookingId);
    const li = bkg?.lineItems?.find(
      (item) => item.id === job.lineItemId || !job.lineItemId && item.siteId === job.siteId
    );
    if (li) {
      li.mountingStatus = "Confirmed for Execution";
    }
    broadcastState(
      `Super Admin unlocked & unassigned branch for ${job.siteCode} (${job.bookingNo})`,
      actor
    );
    return res.json({ ok: true, unassignedJobId: job.id });
  });
  app.post("/api/operations/mounting-jobs", (req, res) => {
    const body = req.body || {};
    const actor = String(body.actor || "Operations").trim() || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const todayIso = nowIso.slice(0, 10);
    const mountingBranch = MOUNTING_BRANCH_PARTS.includes(
      body.mountingBranch
    ) ? body.mountingBranch : inferMountingBranchFromSite(
      body.siteId,
      body.siteCode,
      body.siteLocation,
      db.inventory
    );
    const booking = body.bookingId ? db.bookings.find((b) => b.id === body.bookingId) : void 0;
    const lineItem = (body.lineItemId ? booking?.lineItems?.find((li) => li.id === body.lineItemId) : void 0) || (!body.lineItemId && body.siteId ? booking?.lineItems?.find((li) => li.siteId === body.siteId) : void 0);
    const site = db.inventory.find(
      (s) => body.siteId && s.id === body.siteId || lineItem?.siteId && s.id === lineItem.siteId || body.siteCode && s.code === body.siteCode
    ) || void 0;
    if (!site && !lineItem && !body.siteCode) {
      return res.status(400).json({ error: "Please select a valid hoarding site or booking site." });
    }
    const resolvedSiteId = lineItem?.siteId || site?.id || String(body.siteId || "");
    const resolvedSiteCode = lineItem?.siteCode || site?.code || String(body.siteCode || "");
    const resolvedLocation = lineItem?.siteLocation || site?.location || String(body.siteLocation || "");
    const resolvedSqFt = Number(body.totalSqFt || lineItem?.totalSqFt || site?.totalSqFt || 0);
    const resolvedOption = body.mountingOption || lineItem?.mountingOption || "Mounting Execution";
    const noWorkOrder = resolvedOption === "Mounting by Client" || resolvedOption === "Mounting Not Applicable";
    const worker = !noWorkOrder && mountingBranch === GUWAHATI_HO_BRANCH && body.workerId ? db.masters.workers.find((w) => w.id === body.workerId) : void 0;
    const isFixedRate = Boolean(worker && body.isFixedRate);
    const rate = worker ? isFixedRate ? 0 : Number(body.ratePerSqFt !== void 0 ? body.ratePerSqFt : 4.5) : void 0;
    const computedJobAmount = worker ? isFixedRate ? Math.max(0, Number(body.jobAmount || 0)) : body.jobAmount !== void 0 ? Math.max(0, Number(body.jobAmount || 0)) : Math.round((rate || 4.5) * resolvedSqFt) : noWorkOrder ? 0 : void 0;
    const shouldFreezeWorker = Boolean(worker && body.freezeWorker);
    const scheduledDate = String(body.scheduledDate || lineItem?.periodFrom || todayIso);
    const branchRemarks = String(body.branchAssignmentRemarks || "").trim();
    const remarks = String(body.marketingRemarks || "").trim() || lineItem?.mountingReassignRemarks || booking?.remarks || branchRemarks || `Assigned to ${mountingBranch}`;
    if (booking && lineItem) {
      if (lineItem.mountingStatus === "Confirm Later" && lineItem.confirmLaterReason) {
        lineItem.issueSolvedBy = actor;
        lineItem.issueSolvedDate = todayIso;
      }
      lineItem.mountingStatus = worker ? "Assigned to Worker" : "Confirmed for Execution";
      lineItem.executionConfirmedBy = lineItem.executionConfirmedBy || actor;
      lineItem.executionConfirmedDate = lineItem.executionConfirmedDate || todayIso;
      lineItem.executionConfirmedAt = lineItem.executionConfirmedAt || nowIso;
      if (booking.lineItems.every((item) => isLineItemExecutionConfirmed(item))) {
        booking.status = "Sent to Execution";
      }
    }
    const existingReceipt = booking && lineItem ? (db.flexReceipts || []).find(
      (r) => r.bookingId === booking.id && r.lineItemId === lineItem.id
    ) || (db.flexReceipts || []).find(
      (r) => r.bookingId === booking.id && !r.lineItemId && !r.mountingJobId && r.siteId === lineItem.siteId
    ) : void 0;
    const existingJob = booking && lineItem ? db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.lineItemId === lineItem.id
    ) || db.mountingJobs.find(
      (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === lineItem.siteId
    ) : void 0;
    if (existingJob) {
      if (isJobBranchConfirmedFrozen(existingJob) && existingJob.mountingBranch !== mountingBranch && !verifySuperAdmin(req.headers, req.body)) {
        return res.status(403).json({
          error: "Execution branch is frozen once confirmed. Super Admin authentication is required to modify."
        });
      }
      existingJob.mountingBranch = mountingBranch;
      existingJob.branchAssignedBy = actor;
      existingJob.branchAssignedAt = nowIso;
      if (branchRemarks) existingJob.branchAssignmentRemarks = branchRemarks;
      if (remarks) existingJob.marketingRemarks = remarks;
      if (scheduledDate) existingJob.scheduledDate = scheduledDate;
      if (worker && !noWorkOrder) {
        existingJob.workerId = worker.id;
        existingJob.workerName = worker.name;
        existingJob.isFixedRate = isFixedRate;
        existingJob.ratePerSqFt = rate;
        existingJob.jobAmount = isFixedRate ? Math.max(0, Number(body.jobAmount || 0)) : body.jobAmount !== void 0 ? Math.max(0, Number(body.jobAmount || 0)) : Math.round((rate || 4.5) * existingJob.totalSqFt);
        existingJob.status = "Worker Assigned";
        if (shouldFreezeWorker) {
          existingJob.workerFrozen = true;
          existingJob.workerFrozenBy = actor;
          existingJob.workerFrozenAt = nowIso;
        }
      }
      if (existingReceipt && !existingJob.flexReceiptNo) {
        existingJob.flexReceiptId = existingReceipt.id;
        existingJob.flexReceiptNo = existingReceipt.receiptNo;
        existingJob.flexReceivedDate = existingReceipt.receivedDate;
        existingJob.flexDespatchDate = existingReceipt.despatchDate;
        existingJob.flexReceivedStatus = existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received";
        existingReceipt.mountingJobId = existingJob.id;
        existingReceipt.movedToMountingJob = true;
      }
      existingJob.updatedAt = nowIso;
      broadcastState(
        `Assigned ${existingJob.siteCode} to ${mountingBranch}`,
        actor
      );
      return res.json(existingJob);
    }
    const newJob = {
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      bookingId: booking?.id || `direct-mnt-${Date.now()}`,
      bookingNo: booking?.bookingNo || `MNT-ASN-${Date.now().toString().slice(-5)}`,
      lineItemId: lineItem?.id || `direct-li-${Date.now()}`,
      siteId: resolvedSiteId,
      siteCode: resolvedSiteCode,
      siteLocation: resolvedLocation,
      clientName: String(body.clientName || booking?.clientName || "Direct / Internal Assignment").trim(),
      campaignName: String(body.campaignName || booking?.campaignName || "Direct Branch Mounting Assignment").trim(),
      totalSqFt: resolvedSqFt,
      mountingOption: resolvedOption,
      mountingBranch,
      branchAssignedBy: actor,
      branchAssignedAt: nowIso,
      branchAssignmentRemarks: branchRemarks || void 0,
      marketingRemarks: remarks,
      workerId: worker?.id,
      workerName: worker?.name,
      workerFrozen: shouldFreezeWorker || void 0,
      workerFrozenBy: shouldFreezeWorker ? actor : void 0,
      workerFrozenAt: shouldFreezeWorker ? nowIso : void 0,
      isFixedRate: worker ? isFixedRate : void 0,
      ratePerSqFt: rate,
      jobAmount: computedJobAmount,
      status: worker ? "Worker Assigned" : "Queued for Execution",
      scheduledDate,
      flexReceivedDate: existingReceipt?.receivedDate,
      flexReceivedStatus: existingReceipt ? existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received" : "Pending Print",
      flexReceiptId: existingReceipt?.id,
      flexReceiptNo: existingReceipt?.receiptNo,
      flexDespatchDate: existingReceipt?.despatchDate,
      confirmedBy: actor,
      updatedAt: nowIso
    };
    db.mountingJobs.unshift(newJob);
    if (existingReceipt) {
      existingReceipt.mountingJobId = newJob.id;
      existingReceipt.movedToMountingJob = true;
      existingReceipt.movedToMountingJobAt = nowIso;
      existingReceipt.movedToMountingJobBy = actor;
    }
    broadcastState(`Assigned mounting job ${newJob.siteCode} to ${mountingBranch}`, actor);
    return res.status(201).json(newJob);
  });
  app.post("/api/operations/mounting-jobs/bulk-assign-branch", (req, res) => {
    const body = req.body || {};
    const jobIds = Array.isArray(body.jobIds) ? body.jobIds : [];
    const items = Array.isArray(body.items) ? body.items : [];
    const mountingBranch = body.mountingBranch;
    if (!MOUNTING_BRANCH_PARTS.includes(mountingBranch)) {
      return res.status(400).json({
        error: "Please select a valid target branch (Silchar, Meghalaya, Tripura, or Guwahati HO)."
      });
    }
    if (jobIds.length === 0 && items.length === 0) {
      return res.status(400).json({ error: "Please select at least one job from Booking Confirm* to assign." });
    }
    const actor = String(body.actor || "Operations").trim() || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const todayIso = nowIso.slice(0, 10);
    const worker = mountingBranch === GUWAHATI_HO_BRANCH && body.workerId ? db.masters.workers.find((w) => w.id === body.workerId) : void 0;
    const scheduledDate = String(body.scheduledDate || "").trim();
    const remarks = String(body.branchAssignmentRemarks || "").trim();
    let updatedCount = 0;
    const updatedJobs = [];
    const normalizedTargets = items.length > 0 ? items : jobIds.map((jobId) => ({ jobId }));
    for (const target of normalizedTargets) {
      let job = target.jobId ? db.mountingJobs.find((j) => j.id === target.jobId) : void 0;
      if (!job && target.bookingId && target.lineItemId) {
        const booking = db.bookings.find((b) => b.id === target.bookingId);
        const li = booking?.lineItems?.find((item) => item.id === target.lineItemId);
        if (!booking || !li) continue;
        job = db.mountingJobs.find(
          (j) => j.bookingId === booking.id && j.lineItemId === li.id
        ) || db.mountingJobs.find(
          (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === li.siteId
        );
        if (li.mountingStatus === "Confirm Later" && li.confirmLaterReason) {
          li.issueSolvedBy = actor;
          li.issueSolvedDate = todayIso;
        }
        li.mountingStatus = worker ? "Assigned to Worker" : "Confirmed for Execution";
        li.executionConfirmedBy = li.executionConfirmedBy || actor;
        li.executionConfirmedDate = li.executionConfirmedDate || todayIso;
        li.executionConfirmedAt = li.executionConfirmedAt || nowIso;
        if (booking.lineItems.every((item) => isLineItemExecutionConfirmed(item))) {
          booking.status = "Sent to Execution";
        }
        if (!job) {
          const existingReceipt = (db.flexReceipts || []).find(
            (r) => r.bookingId === booking.id && r.lineItemId === li.id
          ) || (db.flexReceipts || []).find(
            (r) => r.bookingId === booking.id && !r.lineItemId && !r.mountingJobId && r.siteId === li.siteId
          );
          const noWorkOrder2 = li.mountingOption === "Mounting by Client" || li.mountingOption === "Mounting Not Applicable";
          const rate = !noWorkOrder2 && worker ? 4.5 : void 0;
          job = {
            id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            bookingId: booking.id,
            bookingNo: booking.bookingNo,
            lineItemId: li.id,
            siteId: li.siteId,
            siteCode: li.siteCode,
            siteLocation: li.siteLocation,
            clientName: booking.clientName,
            campaignName: booking.campaignName,
            totalSqFt: li.totalSqFt,
            mountingOption: li.mountingOption || "Mounting Execution",
            mountingBranch,
            branchAssignedBy: actor,
            branchAssignedAt: nowIso,
            branchAssignmentRemarks: remarks || void 0,
            marketingRemarks: li.mountingReassignRemarks || booking.remarks || "Standard execution",
            workerId: !noWorkOrder2 && worker ? worker.id : void 0,
            workerName: !noWorkOrder2 && worker ? worker.name : void 0,
            ratePerSqFt: rate,
            jobAmount: !noWorkOrder2 && worker ? Math.round((rate || 4.5) * li.totalSqFt) : noWorkOrder2 ? 0 : void 0,
            status: !noWorkOrder2 && worker ? "Worker Assigned" : "Queued for Execution",
            scheduledDate: scheduledDate || li.periodFrom || todayIso,
            flexReceivedDate: existingReceipt?.receivedDate,
            flexReceivedStatus: existingReceipt ? existingReceipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received" : "Pending Print",
            flexReceiptId: existingReceipt?.id,
            flexReceiptNo: existingReceipt?.receiptNo,
            flexDespatchDate: existingReceipt?.despatchDate,
            confirmedBy: actor,
            updatedAt: nowIso
          };
          db.mountingJobs.unshift(job);
          if (existingReceipt) {
            existingReceipt.mountingJobId = job.id;
            existingReceipt.movedToMountingJob = true;
            existingReceipt.movedToMountingJobAt = nowIso;
            existingReceipt.movedToMountingJobBy = actor;
          }
          updatedCount += 1;
          updatedJobs.push(job);
          continue;
        }
      }
      if (!job) continue;
      if (isJobBranchConfirmedFrozen(job) && job.mountingBranch !== mountingBranch && !verifySuperAdmin(req.headers, req.body)) {
        return res.status(403).json({
          error: `Execution branch for ${job.siteCode} is frozen. Super Admin authentication is required to modify.`
        });
      }
      if (job.mountingBranch !== mountingBranch || !job.branchAssignedBy) {
        job.mountingBranch = mountingBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (remarks) job.branchAssignmentRemarks = remarks;
      if (scheduledDate) job.scheduledDate = scheduledDate;
      const noWorkOrder = job.mountingOption === "Mounting by Client" || job.mountingOption === "Mounting Not Applicable";
      if (worker && !noWorkOrder) {
        const rate = job.ratePerSqFt || 4.5;
        job.workerId = worker.id;
        job.workerName = worker.name;
        job.ratePerSqFt = rate;
        job.jobAmount = Math.round(rate * job.totalSqFt);
        if (job.status === "Queued for Execution") {
          job.status = "Worker Assigned";
        }
      }
      job.updatedAt = nowIso;
      updatedCount += 1;
      updatedJobs.push(job);
    }
    if (updatedCount === 0) {
      return res.status(404).json({ error: "No matching jobs found to assign." });
    }
    broadcastState(`Assigned ${updatedCount} mounting job(s) to ${mountingBranch}`, actor);
    return res.json({ updatedCount, mountingBranch, jobs: updatedJobs });
  });
  const generateNextFlexReceiptNo = () => {
    let maxSeq = 0;
    for (const r of db.flexReceipts || []) {
      const m = /(\d+)$/.exec(r.receiptNo || "");
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    return `BNAS-FLX-2026-${String(maxSeq + 1).padStart(3, "0")}`;
  };
  const generateNextFlexDespatchNo = () => {
    let maxSeq = 0;
    for (const r of db.flexReceipts || []) {
      const m = /(\d+)$/.exec(r.despatchNo || "");
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    return `BNAS-DSP-2026-${String(maxSeq + 1).padStart(3, "0")}`;
  };
  const syncOrCreateMountingJobFromReceipt = (receipt, actor, createIfMissing) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    let job = db.mountingJobs.find(
      (j) => receipt.mountingJobId && j.id === receipt.mountingJobId || receipt.bookingId && receipt.lineItemId && j.bookingId === receipt.bookingId && j.lineItemId === receipt.lineItemId || receipt.bookingId && j.bookingId === receipt.bookingId && j.siteId === receipt.siteId
    );
    if (!job && createIfMissing) {
      const bkg = receipt.bookingId ? db.bookings.find((b) => b.id === receipt.bookingId) : void 0;
      const li = bkg?.lineItems?.find(
        (item) => receipt.lineItemId && item.id === receipt.lineItemId || receipt.siteId && item.siteId === receipt.siteId
      );
      if (bkg && li) {
        if (li.mountingStatus === "Confirm Later" && li.confirmLaterReason) {
          li.issueSolvedBy = actor;
          li.issueSolvedDate = receipt.receivedDate;
        }
        li.mountingStatus = "Confirmed for Execution";
        li.executionConfirmedBy = li.executionConfirmedBy || actor;
        li.executionConfirmedDate = li.executionConfirmedDate || receipt.receivedDate;
        li.executionConfirmedAt = li.executionConfirmedAt || (/* @__PURE__ */ new Date()).toISOString();
        const allConfirmed = bkg.lineItems.every((item) => isLineItemExecutionConfirmed(item));
        if (allConfirmed) {
          bkg.status = "Sent to Execution";
        }
      }
      job = {
        id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        bookingId: bkg?.id || receipt.bookingId || `flex-job-${receipt.id}`,
        bookingNo: bkg?.bookingNo || receipt.bookingNo || receipt.receiptNo,
        lineItemId: li?.id || receipt.lineItemId || receipt.id,
        siteId: li?.siteId || receipt.siteId,
        siteCode: li?.siteCode || receipt.siteCode,
        siteLocation: li?.siteLocation || receipt.siteLocation,
        clientName: bkg?.clientName || receipt.clientName,
        campaignName: bkg?.campaignName || receipt.campaignName,
        totalSqFt: li?.totalSqFt || receipt.totalSqFt,
        mountingOption: li?.mountingOption || "Mounting Execution",
        marketingRemarks: li?.mountingReassignRemarks || bkg?.remarks || receipt.receiptRemarks || `Flex Receipt ${receipt.receiptNo} (${receipt.printerOrSource})`,
        status: "Queued for Execution",
        scheduledDate: receipt.despatchDate || li?.periodFrom || receipt.receivedDate,
        flexReceivedDate: receipt.receivedDate,
        flexReceivedTime: receipt.receivedTime,
        flexReceivedStatus: receipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received",
        flexReceiptId: receipt.id,
        flexReceiptNo: receipt.receiptNo,
        flexMovedToJobAt: receipt.movedToMountingJobAt || nowIso,
        flexDespatchDate: receipt.despatchDate,
        flexDespatchTime: receipt.despatchTime,
        confirmedBy: actor,
        updatedAt: nowIso
      };
      db.mountingJobs.unshift(job);
    }
    if (job) {
      const movedAt = receipt.movedToMountingJobAt || nowIso;
      job.flexReceiptId = receipt.id;
      job.flexReceiptNo = receipt.receiptNo;
      job.flexReceivedDate = receipt.receivedDate;
      job.flexReceivedTime = receipt.receivedTime;
      job.flexMovedToJobAt = movedAt;
      job.flexReceivedStatus = receipt.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received";
      if (receipt.despatchDate) {
        job.flexDespatchDate = receipt.despatchDate;
      }
      if (receipt.despatchTime) {
        job.flexDespatchTime = receipt.despatchTime;
      }
      const noWorkOrder = job.mountingOption === "Mounting by Client" || job.mountingOption === "Mounting Not Applicable";
      if (isJobBranchConfirmedFrozen(job) && receipt.despatchStatus === "Dispatched to Worker" && !noWorkOrder && receipt.workerId) {
        job.workerId = receipt.workerId;
        job.workerName = receipt.workerName;
        const rate = job.ratePerSqFt || 4.5;
        job.ratePerSqFt = rate;
        job.jobAmount = Math.round(rate * job.totalSqFt);
        if (receipt.despatchDate) job.scheduledDate = receipt.despatchDate;
        if (job.status === "Queued for Execution") {
          job.status = "Worker Assigned";
        }
      }
      job.updatedAt = nowIso;
      receipt.mountingJobId = job.id;
      receipt.movedToMountingJob = true;
      receipt.movedToMountingJobAt = movedAt;
      receipt.movedToMountingJobBy = receipt.movedToMountingJobBy || actor;
    }
    return job;
  };
  app.post("/api/operations/flex-receipts", (req, res) => {
    const body = req.body || {};
    const now = /* @__PURE__ */ new Date();
    const nowIso = now.toISOString();
    const fallbackTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const receivedDate = String(body.receivedDate || nowIso.slice(0, 10)).trim();
    const receivedTime = String(body.receivedTime || fallbackTime).trim();
    const siteId = String(body.siteId || "").trim();
    const site = db.inventory.find((s) => s.id === siteId);
    const siteCode = String(body.siteCode || site?.code || "").trim();
    const siteLocation = String(body.siteLocation || site?.location || "").trim();
    if (!siteCode) {
      return res.status(400).json({ error: "Site Code is required for Flex Receipt." });
    }
    const actor = String(body.actor || "Operations").trim() || "Operations";
    const despatchNow = Boolean(body.despatchNow && body.workerId && body.despatchDate);
    const despatchTime = despatchNow ? String(body.despatchTime || fallbackTime).trim() : void 0;
    const moveToMountingJob = body.moveToMountingJob !== false || despatchNow;
    const worker = body.workerId ? db.masters.workers.find((w) => w.id === body.workerId) : void 0;
    const matchedJob = db.mountingJobs.find(
      (j) => body.mountingJobId && j.id === body.mountingJobId || body.bookingId && body.lineItemId && j.bookingId === body.bookingId && j.lineItemId === body.lineItemId || body.bookingId && j.bookingId === body.bookingId && j.siteId === siteId
    );
    const receipt = {
      id: `flx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      receiptNo: generateNextFlexReceiptNo(),
      receivedDate,
      receivedTime,
      bookingId: body.bookingId || matchedJob?.bookingId || void 0,
      bookingNo: body.bookingNo || matchedJob?.bookingNo || void 0,
      lineItemId: body.lineItemId || matchedJob?.lineItemId || void 0,
      mountingJobId: body.mountingJobId || matchedJob?.id || void 0,
      siteId: siteId || matchedJob?.siteId || "",
      siteCode,
      siteLocation,
      clientName: String(body.clientName || matchedJob?.clientName || "Direct / Store Stock"),
      campaignName: String(body.campaignName || matchedJob?.campaignName || "General Campaign"),
      totalSqFt: Number(body.totalSqFt || site?.totalSqFt || matchedJob?.totalSqFt || 0),
      printerOrSource: String(body.printerOrSource || "Printer / Store").trim(),
      rollsOrQty: Math.max(1, Number(body.rollsOrQty || 1)),
      condition: body.condition === "Damaged / Reprint Needed" ? "Damaged / Reprint Needed" : "Good / Ready",
      receiptRemarks: String(body.receiptRemarks || "").trim(),
      receivedBy: actor,
      despatchStatus: despatchNow ? "Dispatched to Worker" : "Received (In Store)",
      despatchDate: despatchNow ? String(body.despatchDate) : void 0,
      despatchTime,
      workerId: despatchNow ? worker?.id || String(body.workerId) : void 0,
      workerName: despatchNow ? worker?.name || String(body.workerName || "") : void 0,
      despatchRemarks: despatchNow ? String(body.despatchRemarks || "").trim() : void 0,
      dispatchedBy: despatchNow ? actor : void 0,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    if (!Array.isArray(db.flexReceipts)) db.flexReceipts = [];
    db.flexReceipts.unshift(receipt);
    const syncedJob = syncOrCreateMountingJobFromReceipt(
      receipt,
      actor,
      moveToMountingJob
    );
    broadcastState(
      `Generated Flex Receipt ${receipt.receiptNo} (${receipt.siteCode}) on ${receivedDate} ${receivedTime}${syncedJob ? " & moved to Mounting Job" : ""}${despatchNow ? ` & dispatched to ${receipt.workerName}` : ""}`,
      actor
    );
    return res.json(receipt);
  });
  app.post("/api/operations/flex-receipts/:id/move-to-mounting", (req, res) => {
    const receipt = (db.flexReceipts || []).find((r) => r.id === req.params.id);
    if (!receipt) return res.status(404).json({ error: "Flex receipt record not found." });
    const actor = String(req.body?.actor || "Operations").trim() || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    receipt.movedToMountingJobAt = nowIso;
    receipt.movedToMountingJobBy = actor;
    const job = syncOrCreateMountingJobFromReceipt(receipt, actor, true);
    receipt.updatedAt = nowIso;
    broadcastState(
      `Moved Flex Receipt ${receipt.receiptNo} (${receipt.siteCode}) to Mounting Job`,
      actor
    );
    return res.json({ receipt, job });
  });
  app.post("/api/operations/flex-despatch", (req, res) => {
    const body = req.body || {};
    const now = /* @__PURE__ */ new Date();
    const nowIso = now.toISOString();
    const fallbackTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const despatchDate = String(body.despatchDate || nowIso.slice(0, 10)).trim();
    const despatchTime = String(body.despatchTime || fallbackTime).trim();
    const siteId = String(body.siteId || "").trim();
    const site = db.inventory.find((s) => s.id === siteId);
    const siteCode = String(body.siteCode || site?.code || "").trim();
    const siteLocation = String(body.siteLocation || site?.location || "").trim();
    if (!siteCode) {
      return res.status(400).json({ error: "Site Code is required for Flex Despatch." });
    }
    const despatchMode = ["Handover to Worker", "Branch Courier / Bus", "Company Vehicle", "Self Pickup by Client", "Other"].includes(
      body.despatchMode
    ) ? body.despatchMode : body.workerId ? "Handover to Worker" : "Branch Courier / Bus";
    const despatchBranch = body.despatchBranch && MOUNTING_BRANCH_PARTS.includes(body.despatchBranch) ? body.despatchBranch : inferMountingBranchFromSite(siteId, siteCode, siteLocation, db.inventory);
    const worker = body.workerId ? db.masters.workers.find((w) => w.id === body.workerId) : void 0;
    if (body.workerId && !worker) {
      return res.status(404).json({ error: "Selected worker not found in Master." });
    }
    if (despatchMode === "Handover to Worker" && !worker && !body.despatchBranch) {
      return res.status(400).json({ error: "Please select a worker or target branch for flex despatch." });
    }
    const actor = String(body.actor || "Operations").trim() || "Operations";
    const matchedJob = db.mountingJobs.find(
      (j) => body.mountingJobId && j.id === body.mountingJobId || body.bookingId && body.lineItemId && j.bookingId === body.bookingId && j.lineItemId === body.lineItemId || body.bookingId && j.bookingId === body.bookingId && j.siteId === siteId
    );
    const receipt = {
      id: `flx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      receiptNo: generateNextFlexReceiptNo(),
      despatchNo: generateNextFlexDespatchNo(),
      receivedDate: String(body.receivedDate || despatchDate),
      receivedTime: String(body.receivedTime || despatchTime),
      bookingId: body.bookingId || matchedJob?.bookingId || void 0,
      bookingNo: body.bookingNo || matchedJob?.bookingNo || void 0,
      lineItemId: body.lineItemId || matchedJob?.lineItemId || void 0,
      mountingJobId: body.mountingJobId || matchedJob?.id || void 0,
      siteId: siteId || matchedJob?.siteId || "",
      siteCode,
      siteLocation,
      clientName: String(body.clientName || matchedJob?.clientName || "Direct / Store Stock"),
      campaignName: String(body.campaignName || matchedJob?.campaignName || "General Campaign"),
      totalSqFt: Number(body.totalSqFt || site?.totalSqFt || matchedJob?.totalSqFt || 0),
      printerOrSource: String(body.printerOrSource || "Flex Store / Direct").trim(),
      rollsOrQty: Math.max(1, Number(body.rollsOrQty || 1)),
      condition: body.condition === "Damaged / Reprint Needed" ? "Damaged / Reprint Needed" : "Good / Ready",
      receiptRemarks: String(body.receiptRemarks || "Logged via Flex Despatched Register").trim(),
      receivedBy: actor,
      despatchStatus: "Dispatched to Worker",
      despatchDate,
      despatchTime,
      despatchBranch,
      despatchMode,
      challanOrLrNo: String(body.challanOrLrNo || "").trim() || void 0,
      workerId: worker?.id,
      workerName: worker?.name,
      despatchRemarks: String(body.despatchRemarks || "").trim() || void 0,
      dispatchedBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    if (!Array.isArray(db.flexReceipts)) db.flexReceipts = [];
    db.flexReceipts.unshift(receipt);
    syncOrCreateMountingJobFromReceipt(receipt, actor, false);
    broadcastState(
      `Recorded Flex Despatch ${receipt.despatchNo} (${receipt.siteCode}) on ${despatchDate} ${despatchTime}`,
      actor
    );
    return res.json(receipt);
  });
  app.post("/api/operations/flex-receipts/:id/despatch", (req, res) => {
    const receipt = (db.flexReceipts || []).find((r) => r.id === req.params.id);
    if (!receipt) return res.status(404).json({ error: "Flex receipt record not found." });
    const {
      despatchDate,
      despatchTime,
      workerId,
      despatchBranch,
      despatchMode,
      challanOrLrNo,
      despatchRemarks,
      actor
    } = req.body || {};
    if (!despatchDate) {
      return res.status(400).json({ error: "Despatch date is required." });
    }
    const resolvedMode = ["Handover to Worker", "Branch Courier / Bus", "Company Vehicle", "Self Pickup by Client", "Other"].includes(
      despatchMode
    ) ? despatchMode : workerId ? "Handover to Worker" : "Branch Courier / Bus";
    const worker = workerId ? db.masters.workers.find((w) => w.id === workerId) : void 0;
    if (workerId && !worker) {
      return res.status(404).json({ error: "Selected worker not found in Master." });
    }
    const resolvedBranch = despatchBranch && MOUNTING_BRANCH_PARTS.includes(despatchBranch) ? despatchBranch : receipt.despatchBranch || inferMountingBranchFromSite(
      receipt.siteId,
      receipt.siteCode,
      receipt.siteLocation,
      db.inventory
    );
    if (resolvedMode === "Handover to Worker" && !worker && !despatchBranch) {
      return res.status(400).json({
        error: "Please select a mounting worker or target branch for despatch."
      });
    }
    const now = /* @__PURE__ */ new Date();
    const nowIso = now.toISOString();
    const fallbackTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const actorName = String(actor || "Operations").trim() || "Operations";
    receipt.despatchNo = receipt.despatchNo || generateNextFlexDespatchNo();
    receipt.despatchStatus = "Dispatched to Worker";
    receipt.despatchDate = String(despatchDate);
    receipt.despatchTime = String(despatchTime || fallbackTime).trim();
    receipt.despatchBranch = resolvedBranch;
    receipt.despatchMode = resolvedMode;
    receipt.challanOrLrNo = String(challanOrLrNo || "").trim() || void 0;
    receipt.workerId = worker?.id;
    receipt.workerName = worker?.name;
    receipt.despatchRemarks = String(despatchRemarks || "").trim();
    receipt.dispatchedBy = actorName;
    receipt.updatedAt = nowIso;
    syncOrCreateMountingJobFromReceipt(receipt, actorName, false);
    broadcastState(
      `Dispatched ${receipt.siteCode} (${receipt.despatchNo} / ${receipt.receiptNo})${worker ? ` to ${worker.name}` : resolvedBranch ? ` to ${resolvedBranch}` : ""} on ${despatchDate} ${receipt.despatchTime}`,
      actorName
    );
    return res.json(receipt);
  });
  app.post("/api/operations/flex-receipts/:id/undo-despatch", (req, res) => {
    const receipt = (db.flexReceipts || []).find((r) => r.id === req.params.id);
    if (!receipt) return res.status(404).json({ error: "Flex receipt record not found." });
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    receipt.despatchStatus = "Received (In Store)";
    receipt.despatchNo = void 0;
    receipt.despatchDate = void 0;
    receipt.despatchTime = void 0;
    receipt.despatchBranch = void 0;
    receipt.despatchMode = void 0;
    receipt.challanOrLrNo = void 0;
    receipt.workerId = void 0;
    receipt.workerName = void 0;
    receipt.despatchRemarks = void 0;
    receipt.dispatchedBy = void 0;
    receipt.updatedAt = nowIso;
    const job = db.mountingJobs.find(
      (j) => receipt.mountingJobId && j.id === receipt.mountingJobId || receipt.bookingId && receipt.lineItemId && j.bookingId === receipt.bookingId && j.lineItemId === receipt.lineItemId
    );
    if (job) {
      job.flexReceivedStatus = "Flex Received";
      job.flexDespatchDate = void 0;
      job.flexDespatchTime = void 0;
      job.updatedAt = nowIso;
    }
    broadcastState(
      `Reverted flex despatch for ${receipt.siteCode} back to In Store`,
      String(req.body?.actor || "Operations")
    );
    return res.json(receipt);
  });
  app.delete("/api/operations/flex-receipts/:id", (req, res) => {
    const idx = (db.flexReceipts || []).findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Flex receipt record not found." });
    const removed = db.flexReceipts[idx];
    db.flexReceipts.splice(idx, 1);
    const hasOtherForJob = db.flexReceipts.find(
      (r) => removed.mountingJobId && r.mountingJobId === removed.mountingJobId || removed.bookingId && removed.lineItemId && r.bookingId === removed.bookingId && r.lineItemId === removed.lineItemId
    );
    const job = db.mountingJobs.find(
      (j) => removed.mountingJobId && j.id === removed.mountingJobId || removed.bookingId && removed.lineItemId && j.bookingId === removed.bookingId && j.lineItemId === removed.lineItemId
    );
    if (job) {
      if (hasOtherForJob) {
        job.flexReceiptId = hasOtherForJob.id;
        job.flexReceiptNo = hasOtherForJob.receiptNo;
        job.flexReceivedDate = hasOtherForJob.receivedDate;
        job.flexReceivedTime = hasOtherForJob.receivedTime;
        job.flexMovedToJobAt = hasOtherForJob.movedToMountingJobAt;
        job.flexDespatchDate = hasOtherForJob.despatchDate;
        job.flexDespatchTime = hasOtherForJob.despatchTime;
        job.flexReceivedStatus = hasOtherForJob.despatchStatus === "Dispatched to Worker" ? "Dispatched to Site" : "Flex Received";
      } else {
        job.flexReceivedStatus = "Pending Print";
        job.flexReceivedDate = void 0;
        job.flexReceivedTime = void 0;
        job.flexReceiptId = void 0;
        job.flexReceiptNo = void 0;
        job.flexMovedToJobAt = void 0;
        job.flexDespatchDate = void 0;
        job.flexDespatchTime = void 0;
      }
      job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    broadcastState(`Deleted flex receipt ${removed.receiptNo}`, "Operations");
    return res.json({ ok: true });
  });
  app.post("/api/ppt-proposals", (req, res) => {
    const proposal = {
      id: `ppt-${Date.now()}`,
      ...req.body,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.pptProposals.unshift(proposal);
    broadcastState(`Saved PPT Proposal "${proposal.title}"`, proposal.createdBy || "Marketing");
    return res.json(proposal);
  });
  app.post("/api/purchase-orders", (req, res) => {
    const requestedJobIds = Array.from(
      new Set(
        [
          ...Array.isArray(req.body?.mountingJobIds) ? req.body.mountingJobIds : [],
          ...req.body?.mountingJobId ? [req.body.mountingJobId] : []
        ].map((id) => String(id || "").trim()).filter(Boolean)
      )
    );
    const targetJobs = requestedJobIds.map((id) => db.mountingJobs.find((j) => j.id === id)).filter((j) => Boolean(j));
    if (requestedJobIds.length > 0 && targetJobs.length !== requestedJobIds.length) {
      return res.status(404).json({ error: "One or more selected mounting jobs were not found." });
    }
    if (req.body?.poCategory === "Mounting Execution" || requestedJobIds.length > 0 && (req.body?.poCategory === "Flex Printing" || req.body?.documentType === "Work Order")) {
      for (const tJob of targetJobs) {
        if (!isJobBranchConfirmedFrozen(tJob)) {
          return res.status(403).json({
            error: `Confirm & Lock Execution Branch for ${tJob.siteCode} in Assign Mounting Job before issuing a Mounting Work Order.`
          });
        }
        if (tJob.mountingBranch !== GUWAHATI_HO_BRANCH) {
          return res.status(403).json({
            error: `Work Order / Mounting Execution PO can ONLY be issued for Sent to Guwahati HO FOR MOUNTING (${tJob.siteCode} is under ${tJob.mountingBranch}).`
          });
        }
        if (tJob.mountingOption === "Mounting by Client" || tJob.mountingOption === "Mounting Not Applicable") {
          return res.status(400).json({
            error: `No Work Order / Worker PO is allowed when mounting is set to ${tJob.mountingOption} (${tJob.siteCode}).`
          });
        }
      }
      if (targetJobs.length === 0) {
        const effectiveOpt = req.body?.mountingOption;
        if (effectiveOpt === "Mounting by Client" || effectiveOpt === "Mounting Not Applicable") {
          return res.status(400).json({
            error: `No Work Order / Worker PO is allowed when mounting is set to ${effectiveOpt}.`
          });
        }
      }
      if (targetJobs.length > 1) {
        const workerKeys = new Set(
          targetJobs.map((j) => (j.workerId || j.workerName || "").trim()).filter(Boolean)
        );
        if (workerKeys.size === 0) {
          return res.status(400).json({
            error: "Please select a Worker from Master for the mounting jobs before issuing a consolidated Work Order."
          });
        }
        if (workerKeys.size > 1) {
          return res.status(400).json({
            error: "One consolidated Work Order can only combine mounting jobs assigned to the SAME worker."
          });
        }
      }
    }
    const seq = db.purchaseOrders.length + 41;
    const isWorkOrder = req.body?.documentType === "Work Order" || req.body?.department === "Operations";
    const printClientName = req.body?.printClientName !== void 0 ? Boolean(req.body.printClientName) : req.body?.printClientAndCampaign !== void 0 ? Boolean(req.body.printClientAndCampaign) : true;
    const printCampaignName = req.body?.printCampaignName !== void 0 ? Boolean(req.body.printCampaignName) : req.body?.printClientAndCampaign !== void 0 ? Boolean(req.body.printClientAndCampaign) : true;
    const resolveInventorySpec = (siteId, siteCode) => {
      const matched = db.inventory.find(
        (s) => siteId && s.id === siteId || siteCode && s.code === siteCode
      );
      if (!matched) return null;
      return {
        size: matched.widthFt && matched.heightFt ? `${matched.widthFt} x ${matched.heightFt} ft` : void 0,
        widthFt: matched.widthFt || void 0,
        heightFt: matched.heightFt || void 0,
        lightingType: matched.type || void 0
      };
    };
    const enrichedItems = Array.isArray(req.body?.items) ? req.body.items.map((it) => {
      const spec = resolveInventorySpec(
        it.siteId ? String(it.siteId) : void 0,
        it.siteCode ? String(it.siteCode) : void 0
      );
      return {
        ...it,
        size: it.size && String(it.size).trim() ? String(it.size).trim() : spec?.size,
        widthFt: it.widthFt !== void 0 && Number(it.widthFt) > 0 ? Number(it.widthFt) : spec?.widthFt,
        heightFt: it.heightFt !== void 0 && Number(it.heightFt) > 0 ? Number(it.heightFt) : spec?.heightFt,
        lightingType: it.lightingType && String(it.lightingType).trim() ? String(it.lightingType).trim() : spec?.lightingType
      };
    }) : void 0;
    const topSiteSpec = resolveInventorySpec(
      req.body?.siteId ? String(req.body.siteId) : void 0,
      req.body?.siteCode ? String(req.body.siteCode) : void 0
    );
    const normalizedBudgetLineItems = Array.isArray(req.body?.budgetLineItems) ? req.body.budgetLineItems.map((row, idx) => {
      const amountMode = row.amountMode === "direct" ? "direct" : "calculated";
      const qty = Math.max(1, Number(row.qty || 1));
      const unitRate = Math.max(0, Number(row.unitRate || 0));
      const rawAmt = Math.max(0, Number(row.amount ?? row.estimatedAmount ?? 0));
      const amount = amountMode === "direct" ? rawAmt : rawAmt > 0 ? rawAmt : Math.round(qty * unitRate);
      return {
        id: String(row.id || `po-bgt-${Date.now()}-${idx}`),
        head: String(row.head || "Operations").trim() || "Operations",
        particulars: String(row.particulars || "").trim(),
        amountMode,
        qty: amountMode === "direct" ? 1 : qty,
        unitRate: amountMode === "direct" ? 0 : unitRate,
        amount
      };
    }).filter(
      (r) => Boolean(r.particulars) || r.amount > 0
    ) : void 0;
    const isOpDirectWorkOrder = req.body?.workOrderSeries === "OPDIRECT" || req.body?.department === "Operations" && requestedJobIds.length === 0 && req.body?.poCategory !== "Mounting Execution";
    const currentYear = (/* @__PURE__ */ new Date()).getFullYear();
    const opDirectPrefix = `BNAS/OPDIRECT/${currentYear}/`;
    const nextOpDirectSl = db.purchaseOrders.reduce((maxSl, existingPo) => {
      const num = String(existingPo.poNumber || "");
      if (!num.startsWith(opDirectPrefix)) return maxSl;
      const parsed = parseInt(num.slice(opDirectPrefix.length), 10);
      return Number.isFinite(parsed) && parsed > maxSl ? parsed : maxSl;
    }, 0) + 1;
    const generatedPoNumber = isOpDirectWorkOrder ? `${opDirectPrefix}${String(nextOpDirectSl).padStart(3, "0")}` : isWorkOrder ? `BNAS-WO-${currentYear}-0${seq}` : `BNAS-PO-${currentYear}-0${seq}`;
    const po = {
      id: `po-${Date.now()}`,
      ...req.body,
      jobBookRefNo: req.body?.jobBookRefNo && String(req.body.jobBookRefNo).trim() ? String(req.body.jobBookRefNo).trim() : void 0,
      removeBookRefNo: req.body?.removeBookRefNo && String(req.body.removeBookRefNo).trim() ? String(req.body.removeBookRefNo).trim() : void 0,
      size: req.body?.size && String(req.body.size).trim() ? String(req.body.size).trim() : topSiteSpec?.size,
      lightingType: req.body?.lightingType && String(req.body.lightingType).trim() ? String(req.body.lightingType).trim() : topSiteSpec?.lightingType,
      items: enrichedItems ?? req.body?.items,
      budgetLineItems: normalizedBudgetLineItems && normalizedBudgetLineItems.length > 0 ? normalizedBudgetLineItems : void 0,
      mountingJobIds: requestedJobIds.length > 0 ? requestedJobIds : void 0,
      printClientName,
      printCampaignName,
      printClientAndCampaign: printClientName && printCampaignName,
      poNumber: generatedPoNumber,
      documentType: isWorkOrder ? "Work Order" : "PO",
      workOrderStatus: req.body?.workOrderStatus === "Pending" || req.body?.workOrderStatus === "In-Progress" || req.body?.workOrderStatus === "Completed" ? req.body.workOrderStatus : "Pending",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.purchaseOrders.unshift(po);
    for (const linkedJob of targetJobs) {
      linkedJob.poNumber = po.poNumber;
      linkedJob.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    broadcastState(
      `Issued ${isWorkOrder ? "Work Order" : "PO"} ${po.poNumber}${targetJobs.length > 1 ? ` (${targetJobs.length} Mounting Jobs)` : ""}`,
      po.createdBy || "Team"
    );
    return res.json(po);
  });
  app.patch("/api/purchase-orders/:id/status", (req, res) => {
    const existing = db.purchaseOrders.find((p) => p.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Work Order / Purchase Order not found." });
    }
    const nextStatus = req.body?.workOrderStatus;
    if (nextStatus !== "Pending" && nextStatus !== "In-Progress" && nextStatus !== "Completed") {
      return res.status(400).json({
        error: "Status must be Pending, In-Progress, or Completed."
      });
    }
    const actor = String(req.body?.actor || req.body?.modifiedBy || "Operations").trim() || "Operations";
    existing.workOrderStatus = nextStatus;
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    existing.modifiedBy = actor;
    broadcastState(
      `Updated ${existing.poNumber} status to ${nextStatus}`,
      actor
    );
    return res.json(existing);
  });
  app.patch("/api/purchase-orders/:id", (req, res) => {
    const existing = db.purchaseOrders.find((p) => p.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Work Order / Purchase Order not found." });
    }
    const isWorkOrder = existing.documentType === "Work Order" || existing.poNumber.includes("-WO-") || existing.department === "Operations";
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: isWorkOrder ? `Work Order ${existing.poNumber} is already issued. Admin (Super Admin) authentication is required to modify.` : `Purchase Order ${existing.poNumber} is already issued. Admin (Super Admin) authentication is required to modify.`
      });
    }
    const actor = String(req.body?.modifiedBy || req.body?.actor || "Operations").trim() || "Operations";
    const incomingItems = Array.isArray(req.body?.items) ? req.body.items : existing.items;
    const incomingJobIds = Array.isArray(req.body?.mountingJobIds) ? Array.from(
      new Set(
        req.body.mountingJobIds.map((id) => String(id || "").trim()).filter(Boolean)
      )
    ) : Array.isArray(incomingItems) ? Array.from(
      new Set(
        incomingItems.map((it) => String(it?.mountingJobId || "").trim()).filter(Boolean)
      )
    ) : existing.mountingJobIds || (existing.mountingJobId ? [existing.mountingJobId] : []);
    const linkedJobs = incomingJobIds.map((id) => db.mountingJobs.find((j) => j.id === id)).filter((j) => Boolean(j));
    if ((isWorkOrder || existing.poCategory === "Mounting Execution") && incomingJobIds.length > 0) {
      if (linkedJobs.length !== incomingJobIds.length) {
        return res.status(404).json({ error: "One or more linked mounting jobs were not found." });
      }
      for (const tJob of linkedJobs) {
        if (!isJobBranchConfirmedFrozen(tJob)) {
          return res.status(403).json({
            error: `Confirm & Lock Execution Branch for ${tJob.siteCode} before linking it to a Work Order.`
          });
        }
        if (tJob.mountingBranch !== GUWAHATI_HO_BRANCH) {
          return res.status(403).json({
            error: `Work Order can ONLY include Sent to Guwahati HO FOR MOUNTING jobs (${tJob.siteCode} is under ${tJob.mountingBranch}).`
          });
        }
        if (tJob.mountingOption === "Mounting by Client" || tJob.mountingOption === "Mounting Not Applicable") {
          return res.status(400).json({
            error: `Cannot include ${tJob.siteCode} (${tJob.mountingOption}) in a Mounting Work Order.`
          });
        }
      }
    }
    const resolvedWorker = req.body?.workerId ? db.masters.workers.find((w) => w.id === req.body.workerId) : existing.workerId ? db.masters.workers.find((w) => w.id === existing.workerId) : void 0;
    const nextVendorOrWorkerName = req.body?.vendorOrWorkerName !== void 0 ? String(req.body.vendorOrWorkerName).trim() || existing.vendorOrWorkerName : resolvedWorker?.name || existing.vendorOrWorkerName;
    const nextWorkerId = req.body?.workerId !== void 0 ? req.body.workerId || void 0 : existing.workerId;
    const nextWorkerMobile = req.body?.workerMobile !== void 0 ? String(req.body.workerMobile || "").trim() || void 0 : resolvedWorker?.mobileNo || existing.workerMobile;
    const nextExecutionMode = req.body?.executionMode === "Direct from HO" || req.body?.executionMode === "Despatched to Worker" ? req.body.executionMode : existing.executionMode;
    const nextPrintClientName = req.body?.printClientName !== void 0 ? Boolean(req.body.printClientName) : existing.printClientName !== void 0 ? existing.printClientName : existing.printClientAndCampaign !== void 0 ? existing.printClientAndCampaign : true;
    const nextPrintCampaignName = req.body?.printCampaignName !== void 0 ? Boolean(req.body.printCampaignName) : existing.printCampaignName !== void 0 ? existing.printCampaignName : existing.printClientAndCampaign !== void 0 ? existing.printClientAndCampaign : true;
    const normalizedItems = Array.isArray(incomingItems) ? incomingItems.map((it) => {
      const sqFt = Number(it.totalSqFt || 0);
      const rate = Number(it.rate || 0);
      const amount = it.amount !== void 0 && it.amount !== null && !Number.isNaN(Number(it.amount)) ? Number(it.amount) : Math.round(sqFt * rate);
      const siteIdStr = String(it.siteId || "");
      const siteCodeStr = String(it.siteCode || "");
      const matchedSite = db.inventory.find(
        (s) => siteIdStr && s.id === siteIdStr || siteCodeStr && s.code === siteCodeStr
      );
      const fallbackSize = matchedSite && matchedSite.widthFt && matchedSite.heightFt ? `${matchedSite.widthFt} x ${matchedSite.heightFt} ft` : void 0;
      return {
        mountingJobId: it.mountingJobId ? String(it.mountingJobId) : void 0,
        bookingNo: it.bookingNo ? String(it.bookingNo) : void 0,
        siteId: siteIdStr,
        siteCode: siteCodeStr,
        siteLocation: String(it.siteLocation || ""),
        size: it.size !== void 0 && String(it.size).trim() ? String(it.size).trim() : fallbackSize,
        widthFt: it.widthFt !== void 0 && Number(it.widthFt) > 0 ? Number(it.widthFt) : matchedSite?.widthFt || void 0,
        heightFt: it.heightFt !== void 0 && Number(it.heightFt) > 0 ? Number(it.heightFt) : matchedSite?.heightFt || void 0,
        lightingType: it.lightingType !== void 0 && String(it.lightingType).trim() ? String(it.lightingType).trim() : matchedSite?.type || void 0,
        clientName: it.clientName !== void 0 ? String(it.clientName) : void 0,
        campaignName: it.campaignName !== void 0 ? String(it.campaignName) : void 0,
        executionMode: it.executionMode === "Direct from HO" || it.executionMode === "Despatched to Worker" ? it.executionMode : nextExecutionMode,
        jobStatus: it.jobStatus ? String(it.jobStatus) : void 0,
        totalSqFt: sqFt,
        rate,
        amount,
        isFixedRate: Boolean(it.isFixedRate)
      };
    }) : void 0;
    const computedTotalSqFt = normalizedItems && normalizedItems.length > 0 ? normalizedItems.reduce((sum, it) => sum + Number(it.totalSqFt || 0), 0) : req.body?.totalSqFt !== void 0 ? Number(req.body.totalSqFt || 0) : existing.totalSqFt;
    const nextBudgetLineItems = Array.isArray(req.body?.budgetLineItems) ? req.body.budgetLineItems.map((row, idx) => {
      const amountMode = row.amountMode === "direct" ? "direct" : "calculated";
      const qty = Math.max(1, Number(row.qty || 1));
      const unitRate = Math.max(0, Number(row.unitRate || 0));
      const rawAmt = Math.max(0, Number(row.amount ?? row.estimatedAmount ?? 0));
      const amount = amountMode === "direct" ? rawAmt : rawAmt > 0 ? rawAmt : Math.round(qty * unitRate);
      return {
        id: String(row.id || `po-bgt-${Date.now()}-${idx}`),
        head: String(row.head || "Operations").trim() || "Operations",
        particulars: String(row.particulars || "").trim(),
        amountMode,
        qty: amountMode === "direct" ? 1 : qty,
        unitRate: amountMode === "direct" ? 0 : unitRate,
        amount
      };
    }).filter(
      (r) => Boolean(r.particulars) || r.amount > 0
    ) : existing.budgetLineItems;
    const budgetLinesSum = Array.isArray(nextBudgetLineItems) ? nextBudgetLineItems.reduce((sum, it) => sum + Number(it.amount || 0), 0) : 0;
    const computedAmount = normalizedItems && normalizedItems.length > 0 ? normalizedItems.reduce((sum, it) => sum + Number(it.amount || 0), 0) + budgetLinesSum : req.body?.amount !== void 0 ? Number(req.body.amount || 0) : budgetLinesSum > 0 ? budgetLinesSum : existing.amount;
    const nextLinkedBookings = normalizedItems && normalizedItems.length > 0 ? Array.from(new Set(normalizedItems.map((i) => i.bookingNo || "").filter(Boolean))) : existing.linkedBookingNos;
    const derivedClients = normalizedItems && normalizedItems.length > 0 ? Array.from(new Set(normalizedItems.map((i) => (i.clientName || "").trim()).filter(Boolean))) : [];
    const derivedCampaigns = normalizedItems && normalizedItems.length > 0 ? Array.from(
      new Set(normalizedItems.map((i) => (i.campaignName || "").trim()).filter(Boolean))
    ) : [];
    const prevJobIds = new Set(
      existing.mountingJobIds && existing.mountingJobIds.length > 0 ? existing.mountingJobIds : existing.mountingJobId ? [existing.mountingJobId] : []
    );
    existing.vendorOrWorkerName = nextVendorOrWorkerName;
    existing.workerId = nextWorkerId;
    existing.workerMobile = nextWorkerMobile;
    existing.executionMode = nextExecutionMode;
    existing.printClientName = nextPrintClientName;
    existing.printCampaignName = nextPrintCampaignName;
    existing.printClientAndCampaign = nextPrintClientName && nextPrintCampaignName;
    if (req.body?.description !== void 0) {
      existing.description = String(req.body.description);
    }
    if (req.body?.jobBookRefNo !== void 0) {
      const trimmedJobRef = String(req.body.jobBookRefNo || "").trim();
      existing.jobBookRefNo = trimmedJobRef || void 0;
    }
    if (req.body?.removeBookRefNo !== void 0) {
      const trimmedRemoveRef = String(req.body.removeBookRefNo || "").trim();
      existing.removeBookRefNo = trimmedRemoveRef || void 0;
    }
    if (req.body?.workOrderStatus === "Pending" || req.body?.workOrderStatus === "In-Progress" || req.body?.workOrderStatus === "Completed") {
      existing.workOrderStatus = req.body.workOrderStatus;
    }
    if (req.body?.budgetLineItems !== void 0) {
      existing.budgetLineItems = nextBudgetLineItems && nextBudgetLineItems.length > 0 ? nextBudgetLineItems : void 0;
    }
    if (normalizedItems) {
      existing.items = normalizedItems;
      existing.siteCode = normalizedItems.length === 1 ? normalizedItems[0].siteCode : normalizedItems.length > 1 ? `${normalizedItems.length} Sites (${normalizedItems.map((i) => i.siteCode).join(", ")})` : existing.siteCode;
      existing.siteId = normalizedItems.length === 1 ? normalizedItems[0].siteId : void 0;
      existing.rate = normalizedItems.length === 1 ? normalizedItems[0].rate : void 0;
    } else if (req.body?.rate !== void 0) {
      existing.rate = Number(req.body.rate);
    }
    existing.totalSqFt = computedTotalSqFt;
    existing.amount = computedAmount;
    existing.linkedBookingNos = nextLinkedBookings;
    existing.clientName = req.body?.clientName !== void 0 ? String(req.body.clientName) : derivedClients.length > 0 ? derivedClients.join(", ") : existing.clientName;
    existing.campaignName = req.body?.campaignName !== void 0 ? String(req.body.campaignName) : derivedCampaigns.length > 0 ? derivedCampaigns.join(", ") : existing.campaignName;
    existing.mountingJobIds = incomingJobIds.length > 0 ? incomingJobIds : void 0;
    existing.mountingJobId = incomingJobIds[0] || void 0;
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    existing.modifiedBy = actor;
    for (const oldJobId of prevJobIds) {
      if (!incomingJobIds.includes(oldJobId)) {
        const removedJob = db.mountingJobs.find((j) => j.id === oldJobId);
        if (removedJob && removedJob.poNumber === existing.poNumber) {
          removedJob.poNumber = void 0;
          removedJob.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        }
      }
    }
    for (const linkedJob of linkedJobs) {
      linkedJob.poNumber = existing.poNumber;
      if (nextWorkerId) {
        linkedJob.workerId = nextWorkerId;
        linkedJob.workerName = nextVendorOrWorkerName;
      }
      const matchedLine = normalizedItems?.find((i) => i.mountingJobId === linkedJob.id);
      if (matchedLine) {
        linkedJob.isFixedRate = Boolean(matchedLine.isFixedRate);
        if (matchedLine.isFixedRate) {
          linkedJob.jobAmount = matchedLine.amount;
        } else if (matchedLine.rate > 0) {
          linkedJob.ratePerSqFt = matchedLine.rate;
          linkedJob.jobAmount = matchedLine.amount;
        }
        if (matchedLine.executionMode === "Direct from HO" || matchedLine.executionMode === "Despatched to Worker") {
          linkedJob.executionMode = matchedLine.executionMode;
        }
        if (matchedLine.jobStatus === "Queued for Execution" || matchedLine.jobStatus === "Worker Assigned" || matchedLine.jobStatus === "Mounted" || matchedLine.jobStatus === "Remounting Required") {
          linkedJob.status = matchedLine.jobStatus;
        }
      }
      linkedJob.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    broadcastState(
      `Modified ${isWorkOrder ? "Work Order" : "PO"} ${existing.poNumber}`,
      actor
    );
    return res.json(existing);
  });
  const buildMonthlyExpenseBreakup = (periodFrom, periodTo, totalAmount) => {
    const startMatch = periodFrom.match(/^(\d{4})-(\d{2})-\d{2}$/);
    const endMatch = periodTo.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (!startMatch || !endMatch) return null;
    const startY = Number(startMatch[1]);
    const startM = Number(startMatch[2]);
    const endY = Number(endMatch[1]);
    const endM = Number(endMatch[2]);
    const totalMonths = (endY - startY) * 12 + (endM - startM) + 1;
    if (totalMonths < 1 || totalMonths > 120) return null;
    const MONTH_NAMES = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec"
    ];
    const baseMonthly = Math.floor(totalAmount / totalMonths * 100) / 100;
    const rows = [];
    let running = 0;
    for (let i = 0; i < totalMonths; i++) {
      const mIdx = (startM - 1 + i) % 12;
      const y = startY + Math.floor((startM - 1 + i) / 12);
      const monthKey = `${y}-${String(mIdx + 1).padStart(2, "0")}`;
      const monthLabel = `${MONTH_NAMES[mIdx]} ${y}`;
      const amt = i === totalMonths - 1 ? Math.round((totalAmount - running) * 100) / 100 : baseMonthly;
      running = Math.round((running + amt) * 100) / 100;
      rows.push({ monthKey, monthLabel, amount: amt });
    }
    const monthlyAmount = Math.round(totalAmount / totalMonths * 100) / 100;
    return { periodMonths: totalMonths, monthlyAmount, monthlyBreakup: rows };
  };
  app.post("/api/expenses", (req, res) => {
    const expenseHead = String(req.body?.expenseHead || "").trim().slice(0, 120);
    if (!expenseHead) {
      return res.status(400).json({ error: "Expense Head / Tax Category is required." });
    }
    const requiresTransportMode = /\b(transport|transportation|courier|freight|logistics|cargo)\b/i.test(
      expenseHead
    );
    const modeOfTransport = String(req.body?.modeOfTransport || "").trim().slice(0, 120);
    if (requiresTransportMode && !modeOfTransport) {
      return res.status(400).json({
        error: "Mode of Transport is required when Transportation / Courier is selected."
      });
    }
    const amount = Math.round(Number(req.body?.amount || 0) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Expense amount must be greater than zero." });
    }
    const expenseDate = String(req.body?.expenseDate || "").trim() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      return res.status(400).json({ error: "Valid Expense Date (YYYY-MM-DD) is required." });
    }
    const department = req.body?.department === "Operations" ? "Operations" : "Finance";
    const rawSiteId = String(req.body?.siteId || "").trim();
    const matchedSite = rawSiteId ? db.inventory.find((s) => s.id === rawSiteId) : void 0;
    const periodFrom = String(req.body?.periodFrom || "").trim();
    const periodTo = String(req.body?.periodTo || "").trim();
    let periodMeta;
    if (periodFrom || periodTo) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(periodFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(periodTo)) {
        return res.status(400).json({ error: "Both Period From and Period To dates (YYYY-MM-DD) are required." });
      }
      if (periodTo < periodFrom) {
        return res.status(400).json({ error: "Period To date cannot be earlier than Period From date." });
      }
      const computed = buildMonthlyExpenseBreakup(periodFrom, periodTo, amount);
      if (!computed) {
        return res.status(400).json({ error: "Expense period must be between 1 and 120 months." });
      }
      periodMeta = {
        periodFrom,
        periodTo,
        ...computed
      };
    }
    const jvYear = expenseDate.slice(0, 4);
    const jvPrefix = `BNAS-JV-${jvYear}-`;
    let maxJvSeq = 0;
    const expPrefix = `BNAS-EXP-${jvYear}-`;
    let maxExpSeq = 0;
    for (const existing of db.expenses) {
      const m = String(existing.journalNo || "").match(/^BNAS-JV-(\d{4})-(\d+)$/);
      if (m && m[1] === jvYear) {
        maxJvSeq = Math.max(maxJvSeq, parseInt(m[2], 10) || 0);
      }
      const em = String(existing.expenseNo || "").match(/^BNAS-EXP-(\d{4})-(\d+)$/);
      if (em && em[1] === jvYear) {
        maxExpSeq = Math.max(maxExpSeq, parseInt(em[2], 10) || 0);
      }
    }
    const journalNo = `${jvPrefix}${String(maxJvSeq + 1).padStart(3, "0")}`;
    const expenseNo = `${expPrefix}${String(maxExpSeq + 1).padStart(3, "0")}`;
    const exp = {
      id: `exp-${Date.now()}`,
      expenseNo,
      journalNo,
      department,
      siteId: matchedSite ? matchedSite.id : rawSiteId || void 0,
      siteCode: matchedSite ? matchedSite.code : String(req.body?.siteCode || "").trim().slice(0, 60) || void 0,
      siteLocation: matchedSite ? matchedSite.location : String(req.body?.siteLocation || "").trim().slice(0, 200) || void 0,
      expenseHead,
      modeOfTransport: modeOfTransport || void 0,
      amount,
      expenseDate,
      ...periodMeta || {},
      remarks: String(req.body?.remarks || "").trim().slice(0, 400),
      createdBy: String(req.body?.createdBy || "Team").trim().slice(0, 80) || "Team",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.expenses.unshift(exp);
    broadcastState(
      periodMeta ? `Issued ${expenseNo} / ${journalNo} for ${exp.expenseHead} (${periodMeta.periodMonths} mos @ Rs ${periodMeta.monthlyAmount.toLocaleString("en-IN")}/mo)` : `Issued ${expenseNo} for ${exp.expenseHead}`,
      exp.createdBy || "Team"
    );
    return res.json(exp);
  });
  app.post("/api/actual-billings", (req, res) => {
    const billNo = String(req.body?.billNo || "").trim();
    const baseAmount = Number(req.body?.baseAmount || 0);
    if (!billNo || baseAmount <= 0) {
      return res.status(400).json({ error: "Bill No and Base Amount (> 0) are required." });
    }
    const actor = String(req.body?.actor || "Finance").trim() || "Finance";
    const bill = {
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      ...req.body,
      billNo,
      baseAmount,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.actualBillings.unshift(bill);
    const bkg = db.bookings.find((b) => b.id === bill.bookingId);
    if (bkg && bkg.billingStatus !== "Settled") bkg.billingStatus = "Billed";
    broadcastState(`Recorded Actual Bill ${bill.billNo}`, actor);
    return res.json(bill);
  });
  app.post("/api/actual-billings/batch", (req, res) => {
    const rawBills = Array.isArray(req.body?.bills) ? req.body.bills : [];
    const actor = String(req.body?.actor || "Finance").trim() || "Finance";
    if (rawBills.length === 0) {
      return res.status(400).json({ error: "No site bills provided." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const created = rawBills.filter((b) => String(b?.billNo || "").trim() && Number(b?.baseAmount || 0) > 0).map((b, idx) => ({
      id: `bill-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      ...b,
      billNo: String(b.billNo).trim(),
      baseAmount: Number(b.baseAmount),
      createdAt: nowIso
    }));
    if (created.length === 0) {
      return res.status(400).json({ error: "Each site bill requires Bill No and Base Amount (> 0)." });
    }
    for (let i = created.length - 1; i >= 0; i -= 1) {
      db.actualBillings.unshift(created[i]);
    }
    const bookingIds = new Set(created.map((c) => String(c.bookingId || "")));
    for (const bkg of db.bookings) {
      if (bookingIds.has(bkg.id) && bkg.billingStatus !== "Settled") {
        bkg.billingStatus = "Billed";
      }
    }
    broadcastState(`Posted ${created.length} site-wise Actual Bill(s)`, actor);
    return res.json({ created });
  });
  const ALLOWED_BILLING_DESPATCH_MODES = [
    "SCAN",
    "COURIER",
    "BOTH SCAN & COURIER",
    "HARD COPY"
  ];
  const isCourierDespatchMode = (mode) => mode === "COURIER" || mode === "BOTH SCAN & COURIER";
  const sanitizeIsoDate = (value) => {
    const s = String(value || "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
  };
  app.post("/api/billing-despatches", (req, res) => {
    const mode = String(req.body?.modeOfDespatch || "").trim();
    if (!ALLOWED_BILLING_DESPATCH_MODES.includes(mode)) {
      return res.status(400).json({
        error: "Mode of Despatch must be SCAN, COURIER, BOTH SCAN & COURIER, or HARD COPY."
      });
    }
    const billNoInput = String(req.body?.billNo || "").trim().slice(0, 80);
    const bookingIdInput = String(req.body?.bookingId || "").trim().slice(0, 80);
    const deliveryDate = sanitizeIsoDate(req.body?.deliveryDate);
    if (!deliveryDate) {
      return res.status(400).json({ error: "Valid Delivery Date (YYYY-MM-DD) is required." });
    }
    let resolvedBillId;
    let resolvedBillNo = billNoInput;
    let resolvedBillDate = sanitizeIsoDate(req.body?.billDate) || void 0;
    let resolvedBookingId = bookingIdInput || void 0;
    let resolvedBookingNo = String(req.body?.bookingNo || "").trim().slice(0, 80) || void 0;
    let resolvedClientId = String(req.body?.clientId || "").trim().slice(0, 80);
    let resolvedClientName = String(req.body?.clientName || "").trim().slice(0, 160);
    let resolvedAmount = Number(req.body?.amount || 0);
    const matchedBills = billNoInput ? (db.actualBillings || []).filter(
      (ab) => ab.billNo.trim().toLowerCase() === billNoInput.toLowerCase()
    ) : [];
    if (matchedBills.length > 0) {
      resolvedBillId = matchedBills[0].id;
      resolvedBillNo = matchedBills[0].billNo;
      resolvedBillDate = matchedBills[0].billDate;
      resolvedBookingId = matchedBills[0].bookingId;
      resolvedBookingNo = matchedBills[0].bookingNo;
      resolvedClientId = matchedBills[0].clientId;
      resolvedClientName = matchedBills[0].clientName;
      resolvedAmount = matchedBills.reduce((sum, b) => sum + Number(b.totalBillAmount || 0), 0);
    } else if (bookingIdInput) {
      const matchedBkg = (db.bookings || []).find((b) => b.id === bookingIdInput);
      if (matchedBkg) {
        resolvedBookingId = matchedBkg.id;
        resolvedBookingNo = matchedBkg.bookingNo;
        resolvedBillNo = billNoInput || matchedBkg.bookingNo;
        resolvedClientId = matchedBkg.clientId;
        resolvedClientName = matchedBkg.clientName;
        resolvedAmount = Number(matchedBkg.totalAmount || 0);
      }
    }
    if (!resolvedBillNo) {
      return res.status(400).json({ error: "Select a Bill / Invoice or enter a Bill No." });
    }
    if (!resolvedClientName) {
      return res.status(400).json({ error: "Client / Buyer name could not be resolved." });
    }
    if (!Number.isFinite(resolvedAmount) || resolvedAmount < 0) {
      return res.status(400).json({ error: "Valid non-negative Bill Amount is required." });
    }
    const dateReceivedByClient = sanitizeIsoDate(req.body?.dateReceivedByClient) || void 0;
    const isCourier = isCourierDespatchMode(mode);
    const acknowledgementNo = isCourier ? String(req.body?.acknowledgementNo || "").trim().slice(0, 120) || void 0 : void 0;
    const acknowledgementDate = isCourier ? sanitizeIsoDate(req.body?.acknowledgementDate) || void 0 : void 0;
    const remarks = String(req.body?.remarks || "").trim().slice(0, 400);
    const actor = String(req.body?.actor || "Marketing").trim().slice(0, 100) || "Marketing";
    const list = db.billingDespatches || [];
    let maxSeq = 0;
    for (const r of list) {
      const m = /(\d+)$/.exec(r.despatchRefNo || "");
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const year = deliveryDate.slice(0, 4) || String((/* @__PURE__ */ new Date()).getFullYear());
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const freezeOnSave = Boolean(req.body?.freezeOnSave);
    const record = {
      id: `bdsp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      despatchRefNo: `BNAS-BDR-${year}-${String(maxSeq + 1).padStart(3, "0")}`,
      billId: resolvedBillId,
      billNo: resolvedBillNo,
      billDate: resolvedBillDate,
      bookingId: resolvedBookingId,
      bookingNo: resolvedBookingNo,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      amount: Math.round(resolvedAmount),
      modeOfDespatch: mode,
      deliveryDate,
      dateReceivedByClient,
      acknowledgementNo,
      acknowledgementDate,
      remarks,
      isFrozen: freezeOnSave,
      frozenBy: freezeOnSave ? actor : void 0,
      frozenAt: freezeOnSave ? nowIso : void 0,
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    db.billingDespatches = [record, ...list];
    broadcastState(
      freezeOnSave ? `Logged & Frozen Billing Despatch ${record.billNo} (${record.modeOfDespatch})` : `Logged Billing Despatch ${record.billNo} (${record.modeOfDespatch})`,
      actor
    );
    return res.json(record);
  });
  app.post("/api/billing-despatches/:id/freeze", (req, res) => {
    const record = (db.billingDespatches || []).find((r) => r.id === req.params.id);
    if (!record) {
      return res.status(404).json({ error: "Billing despatch record not found." });
    }
    if (record.isFrozen) {
      return res.json(record);
    }
    const actor = String(req.body?.actor || "Marketing").trim().slice(0, 100) || "Marketing";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    record.isFrozen = true;
    record.frozenBy = actor;
    record.frozenAt = nowIso;
    record.updatedAt = nowIso;
    broadcastState(`Frozen Billing Despatch ${record.billNo}`, actor);
    return res.json(record);
  });
  app.patch("/api/billing-despatches/:id", (req, res) => {
    const record = (db.billingDespatches || []).find((r) => r.id === req.params.id);
    if (!record) {
      return res.status(404).json({ error: "Billing despatch record not found." });
    }
    const wasFrozen = Boolean(record.isFrozen);
    if (wasFrozen && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "This Billing Despatched Register entry is frozen. Super Admin User ID & Password required to modify."
      });
    }
    if (req.body?.modeOfDespatch !== void 0) {
      const nextMode = String(req.body.modeOfDespatch).trim();
      if (!ALLOWED_BILLING_DESPATCH_MODES.includes(nextMode)) {
        return res.status(400).json({
          error: "Mode of Despatch must be SCAN, COURIER, BOTH SCAN & COURIER, or HARD COPY."
        });
      }
      record.modeOfDespatch = nextMode;
    }
    if (req.body?.deliveryDate !== void 0) {
      const nextDelivery = sanitizeIsoDate(req.body.deliveryDate);
      if (!nextDelivery) {
        return res.status(400).json({ error: "Valid Delivery Date (YYYY-MM-DD) is required." });
      }
      record.deliveryDate = nextDelivery;
    }
    if (req.body?.dateReceivedByClient !== void 0) {
      record.dateReceivedByClient = sanitizeIsoDate(req.body.dateReceivedByClient) || void 0;
    }
    if (isCourierDespatchMode(record.modeOfDespatch)) {
      if (req.body?.acknowledgementNo !== void 0) {
        record.acknowledgementNo = String(req.body.acknowledgementNo || "").trim().slice(0, 120) || void 0;
      }
      if (req.body?.acknowledgementDate !== void 0) {
        record.acknowledgementDate = sanitizeIsoDate(req.body.acknowledgementDate) || void 0;
      }
    } else {
      record.acknowledgementNo = void 0;
      record.acknowledgementDate = void 0;
    }
    if (req.body?.remarks !== void 0) {
      record.remarks = String(req.body.remarks || "").trim().slice(0, 400);
    }
    const actor = String(req.body?.actor || (wasFrozen ? "Super Admin" : "Marketing")).trim().slice(0, 100) || (wasFrozen ? "Super Admin" : "Marketing");
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (wasFrozen) {
      if (req.body?.unfreeze === true) {
        record.isFrozen = false;
        record.frozenBy = void 0;
        record.frozenAt = void 0;
      } else {
        record.isFrozen = true;
        record.frozenBy = record.frozenBy || actor;
        record.frozenAt = record.frozenAt || nowIso;
      }
      record.modifiedBy = actor;
      record.modifiedAt = nowIso;
    } else if (req.body?.freeze === true) {
      record.isFrozen = true;
      record.frozenBy = actor;
      record.frozenAt = nowIso;
    }
    record.updatedAt = nowIso;
    broadcastState(
      wasFrozen ? req.body?.unfreeze === true ? `Super Admin unfroze Billing Despatch ${record.billNo}` : `Super Admin modified & re-froze Billing Despatch ${record.billNo}` : `Updated Billing Despatch ${record.billNo}`,
      actor
    );
    return res.json(record);
  });
  app.delete("/api/billing-despatches/:id", (req, res) => {
    const list = db.billingDespatches || [];
    const idx = list.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Billing despatch record not found." });
    }
    const target = list[idx];
    if (target.isFrozen && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "This Billing Despatched Register entry is frozen. Super Admin User ID & Password required to delete."
      });
    }
    const [removed] = list.splice(idx, 1);
    const actor = String(req.body?.actor || (target.isFrozen ? "Super Admin" : "Marketing")).trim().slice(0, 100) || "Marketing";
    broadcastState(
      target.isFrozen ? `Super Admin removed frozen Billing Despatch ${removed.billNo}` : `Removed Billing Despatch ${removed.billNo}`,
      actor
    );
    return res.json({ deleted: true });
  });
  app.post("/api/landlord-agreements", (req, res) => {
    const { lastPayment, ...agrBody } = req.body || {};
    const agr = {
      id: `agr-${Date.now()}`,
      ...agrBody,
      status: agrBody.status === "Expired" ? "Expired" : "Active",
      isLocked: true,
      // Freeze/lock existing record on save
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (agr.renewedFromId) {
      const parent = db.landlordAgreements.find((a) => a.id === agr.renewedFromId);
      if (parent) {
        parent.status = "Expired";
        parent.expiredAt = parent.expiredAt || (/* @__PURE__ */ new Date()).toISOString();
      }
    }
    let createdLastPayment = null;
    if (lastPayment && Number(lastPayment.amountPaid) > 0) {
      const seq = db.landlordPayments.length + 88;
      const paymentDate = typeof lastPayment.paymentDate === "string" && lastPayment.paymentDate ? lastPayment.paymentDate : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const year = /^\d{4}/.test(paymentDate) ? paymentDate.slice(0, 4) : String((/* @__PURE__ */ new Date()).getFullYear());
      const periodFrom = typeof lastPayment.periodFrom === "string" ? lastPayment.periodFrom : "";
      const periodTo = typeof lastPayment.periodTo === "string" ? lastPayment.periodTo : "";
      if (periodTo && (!agr.paidUptoDate || periodTo > agr.paidUptoDate)) {
        agr.paidUptoDate = periodTo;
      }
      const bankDetails = [
        agr.bankName ? `Bank: ${agr.bankName}` : "",
        agr.accountNumber ? `A/C: ${agr.accountNumber}` : "",
        agr.ifscCode ? `IFSC: ${agr.ifscCode}` : "",
        agr.upiId ? `UPI: ${agr.upiId}` : ""
      ].filter(Boolean).join(" | ");
      createdLastPayment = {
        id: `lpay-${Date.now() + 1}`,
        receiptNo: `BNAS-LR-${year}-${String(seq).padStart(3, "0")}`,
        agreementId: agr.id,
        landlordName: agr.landlordName,
        siteCode: Array.isArray(agr.siteCodes) ? agr.siteCodes.join(", ") : "",
        zone: agr.zone || "",
        fileNo: agr.fileNo || "",
        paymentDate,
        periodFrom,
        periodTo,
        periodCovered: lastPayment.periodCovered || (periodFrom && periodTo ? `${periodFrom} to ${periodTo}` : ""),
        amountPaid: Number(lastPayment.amountPaid),
        paymentMode: lastPayment.paymentMode || "Cheque",
        referenceNo: lastPayment.referenceNo || "",
        bankDetails,
        remarks: lastPayment.remarks || `Last recorded payment against ${agr.fileNo}`
      };
      db.landlordPayments.unshift(createdLastPayment);
    }
    db.landlordAgreements.unshift(agr);
    broadcastState(
      createdLastPayment ? `Saved & locked agreement ${agr.fileNo} with last payment ${createdLastPayment.receiptNo}` : `Saved & locked agreement ${agr.fileNo}`,
      "Operations"
    );
    return res.json({ ...agr, createdLastPayment });
  });
  app.patch("/api/landlord-agreements/:id/status", (req, res) => {
    const agr = db.landlordAgreements.find((a) => a.id === req.params.id);
    if (!agr) {
      return res.status(404).json({ error: "Landlord agreement not found." });
    }
    const nextStatus = req.body.status === "Expired" ? "Expired" : "Active";
    agr.status = nextStatus;
    if (nextStatus === "Expired") {
      agr.expiredAt = (/* @__PURE__ */ new Date()).toISOString();
    } else {
      delete agr.expiredAt;
    }
    broadcastState(
      `Marked agreement ${agr.fileNo} as ${nextStatus}`,
      req.body.actor || "Operations"
    );
    return res.json(agr);
  });
  app.patch("/api/landlord-agreements/:id/details", (req, res) => {
    const agr = db.landlordAgreements.find((a) => a.id === req.params.id);
    if (!agr) {
      return res.status(404).json({ error: "Landlord agreement not found." });
    }
    if (typeof req.body.paidUptoDate === "string") {
      if (agr.isLocked !== false && !verifySuperAdmin(req.headers, req.body)) {
        return res.status(403).json({
          error: "Agreement is Auto-Frozen. Super Admin authorization required to modify Paid Upto date."
        });
      }
      agr.paidUptoDate = req.body.paidUptoDate || void 0;
    }
    if (typeof req.body.importantNotes === "string") {
      agr.importantNotes = req.body.importantNotes;
    }
    broadcastState(
      `Updated agreement ${agr.fileNo} details`,
      req.body.actor || "Operations"
    );
    return res.json(agr);
  });
  app.put("/api/landlord-agreements/:id", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin ID & Password required to modify an Auto-Frozen landlord agreement."
      });
    }
    const agr = db.landlordAgreements.find((a) => a.id === req.params.id);
    if (!agr) {
      return res.status(404).json({ error: "Landlord agreement not found." });
    }
    const {
      fileNo,
      periodFrom,
      periodTo,
      agreementAmount,
      monthlyAmount,
      paidUptoDate,
      importantNotes,
      status,
      bankAccountName,
      bankName,
      accountNumber,
      ifscCode,
      upiId,
      proofFileName,
      proofDataUrl
    } = req.body || {};
    if (typeof fileNo === "string" && fileNo.trim()) agr.fileNo = fileNo.trim();
    if (typeof periodFrom === "string" && periodFrom) agr.periodFrom = periodFrom;
    if (typeof periodTo === "string" && periodTo) agr.periodTo = periodTo;
    if (agreementAmount !== void 0) agr.agreementAmount = Number(agreementAmount || 0);
    if (monthlyAmount !== void 0) agr.monthlyAmount = Number(monthlyAmount || 0);
    if (typeof paidUptoDate === "string") {
      agr.paidUptoDate = paidUptoDate || void 0;
    }
    if (typeof importantNotes === "string") {
      agr.importantNotes = importantNotes.trim() || void 0;
    }
    if (status === "Expired" || status === "Active") {
      agr.status = status;
      if (status === "Expired") {
        agr.expiredAt = agr.expiredAt || (/* @__PURE__ */ new Date()).toISOString();
      } else {
        delete agr.expiredAt;
      }
    }
    if (typeof bankAccountName === "string") agr.bankAccountName = bankAccountName;
    if (typeof bankName === "string") agr.bankName = bankName;
    if (typeof accountNumber === "string") agr.accountNumber = accountNumber;
    if (typeof ifscCode === "string") agr.ifscCode = ifscCode;
    if (typeof upiId === "string") agr.upiId = upiId;
    if (typeof proofFileName === "string") agr.proofFileName = proofFileName || void 0;
    if (typeof proofDataUrl === "string") agr.proofDataUrl = proofDataUrl || void 0;
    agr.isLocked = true;
    broadcastState(
      `Super Admin modified Auto-Frozen agreement ${agr.fileNo}`,
      "Super Admin"
    );
    return res.json(agr);
  });
  app.post("/api/landlord-payments", (req, res) => {
    const seq = db.landlordPayments.length + 88;
    const year = typeof req.body.paymentDate === "string" && /^\d{4}/.test(req.body.paymentDate) ? req.body.paymentDate.slice(0, 4) : String((/* @__PURE__ */ new Date()).getFullYear());
    const pay = {
      id: `lpay-${Date.now()}`,
      receiptNo: `BNAS-LR-${year}-${String(seq).padStart(3, "0")}`,
      ...req.body
    };
    if (pay.agreementId && typeof pay.periodTo === "string" && pay.periodTo) {
      const agr = db.landlordAgreements.find((a) => a.id === pay.agreementId);
      if (agr && (!agr.paidUptoDate || pay.periodTo > agr.paidUptoDate)) {
        agr.paidUptoDate = pay.periodTo;
      }
    }
    db.landlordPayments.unshift(pay);
    broadcastState(`Issued Landlord Payment Receipt ${pay.receiptNo}`, "Operations");
    return res.json(pay);
  });
  app.post("/api/campaign-photos", (req, res) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const mountingDate = String(req.body?.mountingDate || "").trim() || nowIso.slice(0, 10);
    const rawStage = String(req.body?.stage || "").trim();
    const stageMap = {
      "First Mounting": "First Mounting",
      "Middle Monitoring": "Middle Monitoring",
      "Middle Mounting": "Middle Monitoring",
      "End Date Monitoring": "End Date Monitoring",
      "End Date": "End Date Monitoring",
      Remounting: "Remounting",
      "Remounting Photo": "Remounting"
    };
    const stage = stageMap[rawStage] || "First Mounting";
    const photoKeys = [
      "gpsShortView",
      "gpsLongView",
      "paperDatedShortView",
      "paperDatedLongView",
      "viewAppsPhoto",
      "highResShortView",
      "highResLongView"
    ];
    const rawDates = req.body?.photoDates && typeof req.body.photoDates === "object" ? req.body.photoDates : null;
    const photoDates = {};
    for (const key of photoKeys) {
      const val = String(rawDates?.[key] || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return res.status(400).json({
          error: "Individual Photo Date (YYYY-MM-DD) is required for all 7 campaign photos."
        });
      }
      photoDates[key] = val;
    }
    const set = {
      id: `cph-${Date.now()}`,
      ...req.body,
      stage,
      mountingDate,
      photoDates,
      uploadedAt: nowIso
    };
    db.campaignPhotos.unshift(set);
    if (set.stage === "First Mounting") {
      for (const job of db.mountingJobs) {
        const matchesBooking = set.bookingId && job.bookingId === set.bookingId || set.bookingNo && job.bookingNo === set.bookingNo;
        const matchesSite = set.siteId && job.siteId === set.siteId || set.siteCode && job.siteCode === set.siteCode;
        if (matchesBooking && matchesSite) {
          job.firstMountingPhotoId = set.id;
          job.firstMountingDate = mountingDate;
          job.status = "Mounted";
          job.updatedAt = nowIso;
        }
      }
    }
    broadcastState(`Uploaded ${set.stage} photos for ${set.siteCode}`, set.uploadedBy || "Operations");
    return res.json(set);
  });
  app.patch("/api/campaign-photos/:id/photo-date", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin authentication is required to modify a frozen photo date."
      });
    }
    const set = db.campaignPhotos.find((p) => p.id === req.params.id);
    if (!set) {
      return res.status(404).json({ error: "Campaign photo set not found." });
    }
    const allowedKeys = /* @__PURE__ */ new Set([
      "gpsShortView",
      "gpsLongView",
      "paperDatedShortView",
      "paperDatedLongView",
      "viewAppsPhoto",
      "highResShortView",
      "highResLongView"
    ]);
    const photoKey = String(req.body?.photoKey || "").trim();
    const photoDate = String(req.body?.photoDate || "").trim();
    if (!allowedKeys.has(photoKey)) {
      return res.status(400).json({ error: "Invalid campaign photo slot." });
    }
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(photoDate)) {
      return res.status(400).json({
        error: "Valid Photo Date (YYYY-MM-DD) is required."
      });
    }
    set.photoDates = {
      ...set.photoDates || {},
      [photoKey]: photoDate
    };
    const actor = String(req.body?.actor || "Super Admin").trim() || "Super Admin";
    broadcastState(
      `Admin modified frozen photo date (${photoKey} \u2192 ${photoDate}) for ${set.siteCode}`,
      actor
    );
    return res.json(set);
  });
  app.post("/api/company-documents", (req, res) => {
    const doc = {
      id: `doc-${Date.now()}`,
      ...req.body,
      uploadedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.companyDocuments.unshift(doc);
    broadcastState(`Stored document ${doc.documentName}`, "Finance");
    return res.json(doc);
  });
  app.post("/api/money-receipts", (req, res) => {
    const seq = db.moneyReceipts.length + 51;
    const receiptDateStr = String(req.body?.receiptDate || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(receiptDateStr)) {
      return res.status(400).json({ error: "Valid Receipt Date (YYYY-MM-DD) is required." });
    }
    const yr = receiptDateStr.slice(0, 4);
    const clientId = String(req.body?.clientId || "").trim();
    const matchedClient = db.masters.clients.find((c) => c.id === clientId);
    const resolvedClientId = matchedClient ? matchedClient.id : clientId;
    const resolvedClientName = matchedClient ? matchedClient.name : String(req.body?.clientName || "").trim().slice(0, 160);
    if (!resolvedClientName) {
      return res.status(400).json({ error: "Valid client selection is required." });
    }
    const amountReceived = Math.round(Number(req.body?.amountReceived || 0) * 100) / 100;
    const tdsAndDeduction = Math.round(Number(req.body?.tdsAndDeduction || 0) * 100) / 100;
    if (!Number.isFinite(amountReceived) || amountReceived <= 0) {
      return res.status(400).json({ error: "Amount Received must be greater than zero." });
    }
    if (!Number.isFinite(tdsAndDeduction) || tdsAndDeduction < 0) {
      return res.status(400).json({ error: "TDS & Other Deduction cannot be negative." });
    }
    const rawBillNo = String(req.body?.billNo || "").trim().slice(0, 400);
    let resolvedBillId = String(req.body?.billId || "").trim().slice(0, 80);
    const rawPurpose = String(req.body?.paymentPurpose || "").trim();
    const paymentPurpose = rawPurpose === "On Account" || rawPurpose === "Advance" || rawPurpose === "Against Bill" ? rawPurpose : rawBillNo && !["ON ACCOUNT", "ADVANCE"].includes(rawBillNo.toUpperCase()) ? "Against Bill" : "On Account";
    const resolveBillIdByNo = (bNo, preferredId) => {
      if (preferredId && preferredId.trim()) return preferredId.trim().slice(0, 80);
      const normNo = bNo.trim().toUpperCase();
      if (!normNo) return "";
      const matched = db.actualBillings.find(
        (b) => b.billNo.trim().toUpperCase() === normNo && (!resolvedClientId || b.clientId === resolvedClientId || b.clientName === resolvedClientName)
      );
      return matched ? matched.id : "";
    };
    let billAllocations;
    if (paymentPurpose === "Against Bill" && Array.isArray(req.body?.billAllocations)) {
      const cleaned = [];
      for (const item of req.body.billAllocations) {
        if (!item || typeof item !== "object") continue;
        const bNo = String(item.billNo || "").trim().slice(0, 80);
        if (!bNo) continue;
        const bId = resolveBillIdByNo(bNo, String(item.billId || ""));
        const recAmt = Number(item.amountReceived || 0);
        const tdsAmt = Number(item.tdsAndDeduction || 0);
        cleaned.push({
          billId: bId,
          billNo: bNo,
          amountReceived: Number.isFinite(recAmt) && recAmt >= 0 ? Math.round(recAmt * 100) / 100 : 0,
          tdsAndDeduction: Number.isFinite(tdsAmt) && tdsAmt >= 0 ? Math.round(tdsAmt * 100) / 100 : 0,
          markBillAsPaid: Boolean(item.markBillAsPaid)
        });
      }
      if (cleaned.length > 0) {
        billAllocations = cleaned;
      }
    }
    let finalBillNo = rawBillNo;
    let finalMarkPaid = paymentPurpose === "Against Bill" ? Boolean(req.body?.markBillAsPaid) : false;
    if (paymentPurpose === "Against Bill") {
      if (billAllocations && billAllocations.length > 0) {
        finalBillNo = billAllocations.map((a) => a.billNo).join(", ");
        resolvedBillId = billAllocations[0].billId || "";
        finalMarkPaid = billAllocations.some((a) => Boolean(a.markBillAsPaid));
      } else if (rawBillNo && !resolvedBillId) {
        resolvedBillId = resolveBillIdByNo(rawBillNo);
      }
    } else {
      resolvedBillId = "";
      billAllocations = void 0;
    }
    const paymentMode = String(req.body?.paymentMode || "NEFT").trim().slice(0, 40) || "NEFT";
    const bankName = String(req.body?.bankName || "").trim().slice(0, 120);
    const referenceNo = String(req.body?.referenceNo || "").trim().slice(0, 120);
    const instrumentDate = String(req.body?.instrumentDate || "").trim().slice(0, 20);
    const remarks = String(req.body?.remarks || "").trim().slice(0, 400);
    const receipt = {
      id: `mr-${Date.now()}`,
      receiptNo: `BNAS-MR-${yr}-${String(seq).padStart(3, "0")}`,
      receiptDate: receiptDateStr,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      paymentPurpose,
      billId: paymentPurpose === "Against Bill" ? resolvedBillId : "",
      billNo: finalBillNo,
      ...billAllocations ? { billAllocations } : {},
      markBillAsPaid: finalMarkPaid,
      amountReceived,
      tdsAndDeduction,
      paymentMode,
      ...bankName ? { bankName } : {},
      referenceNo,
      ...instrumentDate ? { instrumentDate } : {},
      remarks,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.moneyReceipts.unshift(receipt);
    broadcastState(`Issued Money Receipt ${receipt.receiptNo}`, "Finance");
    return res.json(receipt);
  });
  const ALLOWED_CLIENT_ADJUSTMENT_TYPES = [
    "TDS Deduction",
    "Vendor Bill Adjustment",
    "Credit Note / Rate Difference",
    "Discount / Rebate",
    "GST Adjustment",
    "Short Payment / Write-Off",
    "Other Adjustment"
  ];
  app.post("/api/client-adjustments", (req, res) => {
    if (!Array.isArray(db.clientAdjustments)) {
      db.clientAdjustments = [];
    }
    const clientId = String(req.body?.clientId || "").trim();
    const matchedClient = db.masters.clients.find((c) => c.id === clientId);
    if (!matchedClient) {
      return res.status(400).json({ error: "Valid client selection is required." });
    }
    const adjustmentDate = String(req.body?.adjustmentDate || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(adjustmentDate)) {
      return res.status(400).json({ error: "Valid Adjustment Date (YYYY-MM-DD) is required." });
    }
    const rawType = String(req.body?.adjustmentType || "").trim();
    if (!ALLOWED_CLIENT_ADJUSTMENT_TYPES.includes(rawType)) {
      return res.status(400).json({ error: "Valid Adjustment Type is required." });
    }
    const purpose = req.body?.purpose === "On Account" ? "On Account" : "Against Bill";
    const rawAmount = Number(req.body?.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return res.status(400).json({ error: "Credit adjustment amount must be greater than zero." });
    }
    const amount = Math.round(rawAmount * 100) / 100;
    const rawBillNo = String(req.body?.billNo || "").trim().slice(0, 80);
    let resolvedBillId = String(req.body?.billId || "").trim().slice(0, 80);
    if (purpose === "Against Bill") {
      if (!rawBillNo) {
        return res.status(400).json({
          error: "Bill No is required when posting an adjustment Against Bill."
        });
      }
      if (!resolvedBillId) {
        const normNo = rawBillNo.toUpperCase();
        const matchedBill = db.actualBillings.find(
          (b) => b.billNo.trim().toUpperCase() === normNo && (b.clientId === matchedClient.id || b.clientName === matchedClient.name)
        );
        if (matchedBill) {
          resolvedBillId = matchedBill.id;
        }
      }
    }
    const yr = adjustmentDate.slice(0, 4);
    let maxSeq = 0;
    for (const existing of db.clientAdjustments) {
      const m = String(existing.adjustmentNo || "").match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const seq = maxSeq + 1;
    const tdsSectionOrRef = String(req.body?.tdsSectionOrRef || "").trim().slice(0, 120);
    const vendorName = String(req.body?.vendorName || "").trim().slice(0, 140);
    const vendorBillNo = String(req.body?.vendorBillNo || "").trim().slice(0, 80);
    const rawVendorBillDate = String(req.body?.vendorBillDate || "").trim();
    const vendorBillDate = /^\d{4}-\d{2}-\d{2}$/.test(rawVendorBillDate) ? rawVendorBillDate : "";
    const defaultVendorRemark = [
      "Less: Vendor Bill Adjustment",
      vendorName ? `(${vendorName})` : "",
      vendorBillNo ? `V.Bill ${vendorBillNo}` : "",
      purpose === "Against Bill" ? `against Bill ${rawBillNo}` : "on account"
    ].filter(Boolean).join(" ");
    const remarks = String(req.body?.remarks || "").trim().slice(0, 300) || (rawType === "Vendor Bill Adjustment" ? defaultVendorRemark : purpose === "Against Bill" ? `${rawType} credited against Bill ${rawBillNo}` : `${rawType} credited on account`);
    const createdBy = String(req.body?.createdBy || "Finance").trim().slice(0, 80) || "Finance";
    const record = {
      id: `adj-${Date.now()}`,
      adjustmentNo: `BNAS-ADJ-${yr}-${String(seq).padStart(3, "0")}`,
      adjustmentDate,
      clientId: matchedClient.id,
      clientName: matchedClient.name,
      adjustmentType: rawType,
      purpose,
      billId: purpose === "Against Bill" ? resolvedBillId : "",
      billNo: purpose === "Against Bill" ? rawBillNo : "ON ACCOUNT",
      markBillAsPaid: purpose === "Against Bill" ? Boolean(req.body?.markBillAsPaid) : false,
      amount,
      tdsSectionOrRef: tdsSectionOrRef || (vendorBillNo ? `V.Bill ${vendorBillNo}` : void 0),
      vendorName: vendorName || void 0,
      vendorBillNo: vendorBillNo || void 0,
      vendorBillDate: vendorBillDate || void 0,
      remarks,
      createdBy,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.clientAdjustments.unshift(record);
    broadcastState(
      `Posted ${record.adjustmentType} ${record.adjustmentNo} (Rs ${record.amount.toLocaleString("en-IN")}) for ${record.clientName}`,
      createdBy
    );
    return res.json(record);
  });
  app.delete("/api/client-adjustments/:id", (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: "Super Admin authentication is required to delete a TDS / Adjustment entry."
      });
    }
    const { id } = req.params;
    if (!Array.isArray(db.clientAdjustments)) {
      db.clientAdjustments = [];
    }
    const idx = db.clientAdjustments.findIndex((a) => a.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: "Adjustment record not found." });
    }
    const [removed] = db.clientAdjustments.splice(idx, 1);
    const actor = String(req.body?.actor || "Super Admin").trim() || "Super Admin";
    broadcastState(
      `Deleted ${removed.adjustmentType} ${removed.adjustmentNo} for ${removed.clientName}`,
      actor
    );
    return res.json({ ok: true, id });
  });
  const ALLOWED_DIRECTOR_CATEGORIES = /* @__PURE__ */ new Set([
    "Strategic",
    "Approval",
    "Finance",
    "Client",
    "Operations",
    "HR",
    "Personal"
  ]);
  const sanitizeSubtasks = (raw) => {
    if (!Array.isArray(raw)) return void 0;
    return raw.slice(0, 30).map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const obj = item;
      const text = String(obj.text || "").trim().slice(0, 200);
      if (!text) return null;
      return {
        id: String(obj.id || `st-${Date.now()}-${idx}`).slice(0, 60),
        text,
        done: Boolean(obj.done)
      };
    }).filter((x) => x !== null);
  };
  app.post("/api/tasks", (req, res) => {
    const title = String(req.body?.title || "").trim().slice(0, 240);
    if (!title) {
      return res.status(400).json({ error: "Task title is required." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const assignedBy = String(req.body?.assignedBy || req.body?.actor || "Management").trim().slice(0, 100);
    const initialNote = String(req.body?.initialNote || "").trim().slice(0, 500);
    const department = req.body?.department || "Operations";
    const status = req.body?.status || "To Do";
    const rawCat = String(req.body?.category || "").trim();
    const category = ALLOWED_DIRECTOR_CATEGORIES.has(rawCat) ? rawCat : void 0;
    const reminderTime = req.body?.reminderTime ? String(req.body.reminderTime).trim().slice(0, 20) : void 0;
    const subtasks = sanitizeSubtasks(req.body?.subtasks);
    const task = {
      id: `tsk-${Date.now()}`,
      title,
      department,
      assigneeName: String(req.body?.assigneeName || "").trim().slice(0, 100) || department,
      priority: req.body?.priority || "Medium",
      status,
      dueDate: String(req.body?.dueDate || nowIso.slice(0, 10)).slice(0, 20),
      linkedSiteCode: req.body?.linkedSiteCode ? String(req.body.linkedSiteCode).trim().slice(0, 60) : void 0,
      linkedBookingNo: req.body?.linkedBookingNo ? String(req.body.linkedBookingNo).trim().slice(0, 60) : void 0,
      assignedBy,
      latestUpdate: initialNote || void 0,
      updatedBy: assignedBy,
      directorFocus: Boolean(req.body?.directorFocus),
      category,
      reminderTime,
      subtasks: subtasks || [],
      updates: initialNote ? [
        {
          id: `tu-${Date.now()}`,
          status,
          note: initialNote,
          updatedBy: assignedBy,
          department: "Management",
          createdAt: nowIso
        }
      ] : [],
      updatedAt: nowIso
    };
    db.tasks.unshift(task);
    broadcastState(
      `Assigned task "${task.title}" to ${task.department}`,
      assignedBy
    );
    return res.json(task);
  });
  app.patch("/api/tasks/:id", (req, res) => {
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found." });
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const prevStatus = task.status;
    const actor = String(req.body?.actor || req.body?.updatedBy || "Team").trim().slice(0, 100);
    const actorDepartment = req.body?.actorDepartment || task.department;
    const updateNote = typeof req.body?.updateNote === "string" ? req.body.updateNote.trim().slice(0, 500) : "";
    if (typeof req.body?.title === "string" && req.body.title.trim()) {
      task.title = req.body.title.trim().slice(0, 240);
    }
    if (req.body?.department) task.department = req.body.department;
    if (typeof req.body?.assigneeName === "string") {
      task.assigneeName = req.body.assigneeName.trim().slice(0, 100);
    }
    if (req.body?.priority) task.priority = req.body.priority;
    if (req.body?.status) task.status = req.body.status;
    if (typeof req.body?.dueDate === "string" && req.body.dueDate.trim()) {
      task.dueDate = req.body.dueDate.trim().slice(0, 20);
    }
    if (typeof req.body?.linkedSiteCode === "string") {
      task.linkedSiteCode = req.body.linkedSiteCode.trim().slice(0, 60) || void 0;
    }
    if (typeof req.body?.linkedBookingNo === "string") {
      task.linkedBookingNo = req.body.linkedBookingNo.trim().slice(0, 60) || void 0;
    }
    if (typeof req.body?.directorFocus === "boolean") {
      task.directorFocus = req.body.directorFocus;
    }
    if (req.body?.category !== void 0) {
      const rawCat = String(req.body.category || "").trim();
      task.category = ALLOWED_DIRECTOR_CATEGORIES.has(rawCat) ? rawCat : void 0;
    }
    if (typeof req.body?.reminderTime === "string") {
      task.reminderTime = req.body.reminderTime.trim().slice(0, 20) || void 0;
    }
    if (Array.isArray(req.body?.subtasks)) {
      task.subtasks = sanitizeSubtasks(req.body.subtasks) || [];
    }
    const statusChanged = Boolean(req.body?.status && req.body.status !== prevStatus);
    if (!Array.isArray(task.updates)) {
      task.updates = [];
    }
    if (updateNote || statusChanged) {
      const noteText = updateNote || `Status updated from ${prevStatus} to ${task.status}`;
      task.updates.unshift({
        id: `tu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: task.status,
        note: noteText,
        updatedBy: actor,
        department: actorDepartment,
        createdAt: nowIso
      });
      if (updateNote) {
        task.latestUpdate = updateNote;
      } else if (!task.latestUpdate) {
        task.latestUpdate = noteText;
      }
      task.updatedBy = actor;
    }
    task.updatedAt = nowIso;
    const summaryText = updateNote ? `[${task.department}] ${task.title} \u2014 ${task.status}: "${updateNote.slice(0, 60)}"` : `[${task.department}] Updated task "${task.title}" -> ${task.status}`;
    broadcastState(summaryText, actor);
    return res.json(task);
  });
  app.delete("/api/tasks/:id", (req, res) => {
    db.tasks = db.tasks.filter((t) => t.id !== req.params.id);
    broadcastState("Removed task", "Team");
    return res.json({ deleted: true });
  });
  app.post("/api/comments", (req, res) => {
    const comment = {
      id: `cmt-${Date.now()}`,
      ...req.body,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.comments.unshift(comment);
    broadcastState(`New note from ${comment.authorName}`, comment.authorName);
    return res.json(comment);
  });
  app.post("/api/hr/employees", (req, res) => {
    const name = String(req.body?.name || "").trim();
    const designation = String(req.body?.designation || "").trim();
    if (!name || !designation) {
      return res.status(400).json({ error: "Employee name and designation are required." });
    }
    const list = db.hrEmployees || [];
    let maxSeq = 0;
    for (const emp of list) {
      const m = /(\d+)$/.exec(emp.empCode || "");
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    const empCode = `BNAS-EMP-${String(maxSeq + 1).padStart(3, "0")}`;
    const newEmp = {
      id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      empCode,
      name,
      designation,
      department: req.body?.department || "Operations",
      phone: String(req.body?.phone || "").trim(),
      email: String(req.body?.email || "").trim(),
      joiningDate: String(req.body?.joiningDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
      employmentType: req.body?.employmentType || "Full-Time",
      workLocation: String(req.body?.workLocation || "Guwahati HQ (Ulubari)").trim(),
      monthlySalary: Math.max(0, Number(req.body?.monthlySalary || 0)),
      status: req.body?.status || "Active",
      bankAccountNo: String(req.body?.bankAccountNo || "").trim() || void 0,
      panNo: String(req.body?.panNo || "").trim() || void 0,
      aadharNo: String(req.body?.aadharNo || "").trim() || void 0,
      passportPhotoUrl: String(req.body?.passportPhotoUrl || "").trim() || void 0,
      passportPhotoName: String(req.body?.passportPhotoName || "").trim() || void 0,
      aadharDocName: String(req.body?.aadharDocName || "").trim() || void 0,
      aadharDocUrl: String(req.body?.aadharDocUrl || "").trim() || void 0,
      panDocName: String(req.body?.panDocName || "").trim() || void 0,
      panDocUrl: String(req.body?.panDocUrl || "").trim() || void 0,
      emergencyContact: String(req.body?.emergencyContact || "").trim() || void 0
    };
    db.hrEmployees = [newEmp, ...list];
    broadcastState(`Added employee ${newEmp.name} (${newEmp.empCode})`, req.body?.actor || "HR");
    return res.json(newEmp);
  });
  app.patch("/api/hr/employees/:id", (req, res) => {
    const emp = (db.hrEmployees || []).find((e) => e.id === req.params.id);
    if (!emp) return res.status(404).json({ error: "Employee record not found." });
    const { actor: _actor, ...updates } = req.body || {};
    Object.assign(emp, updates);
    if (updates.monthlySalary !== void 0) {
      emp.monthlySalary = Math.max(0, Number(updates.monthlySalary || 0));
    }
    broadcastState(
      `Updated staff profile for ${emp.name} (${emp.empCode})`,
      req.body?.actor || "HR"
    );
    return res.json(emp);
  });
  app.delete("/api/hr/employees/:id", (req, res) => {
    const idx = (db.hrEmployees || []).findIndex((e) => e.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Employee record not found." });
    const [removed] = db.hrEmployees.splice(idx, 1);
    broadcastState(
      `Removed employee ${removed.name} (${removed.empCode})`,
      req.body?.actor || "HR"
    );
    return res.json({ deleted: true });
  });
  app.post("/api/hr/attendance", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const date = String(req.body?.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).trim();
    const status = req.body?.status || "Present";
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: "Employee not found." });
    const actor = String(req.body?.actor || "HR").trim() || "HR";
    const existing = (db.hrAttendance || []).find(
      (a) => a.employeeId === emp.id && a.date === date
    );
    if (existing) {
      existing.status = status;
      if (req.body?.checkInTime !== void 0) existing.checkInTime = req.body.checkInTime || void 0;
      if (req.body?.checkOutTime !== void 0) existing.checkOutTime = req.body.checkOutTime || void 0;
      if (req.body?.remarks !== void 0) existing.remarks = req.body.remarks || void 0;
      existing.markedBy = actor;
      existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      broadcastState(`Updated ${date} attendance for ${emp.name}: ${status}`, actor);
      return res.json(existing);
    }
    const record = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      date,
      status,
      checkInTime: req.body?.checkInTime || (status === "Present" || status === "On Field Duty" ? "09:45" : void 0),
      checkOutTime: req.body?.checkOutTime || void 0,
      remarks: String(req.body?.remarks || "").trim() || void 0,
      markedBy: actor,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.hrAttendance = [record, ...db.hrAttendance || []];
    broadcastState(`Marked ${date} attendance for ${emp.name}: ${status}`, actor);
    return res.json(record);
  });
  app.post("/api/hr/attendance/mark-all-present", (req, res) => {
    const date = String(req.body?.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).trim();
    const actor = String(req.body?.actor || "HR").trim() || "HR";
    const existingList = db.hrAttendance || [];
    let count = 0;
    for (const emp of db.hrEmployees || []) {
      if (emp.status !== "Active") continue;
      const alreadyMarked = existingList.some(
        (a) => a.employeeId === emp.id && a.date === date
      );
      if (alreadyMarked) continue;
      const rec = {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        employeeId: emp.id,
        empCode: emp.empCode,
        employeeName: emp.name,
        department: emp.department,
        date,
        status: "Present",
        checkInTime: "09:45",
        remarks: "Bulk marked active present",
        markedBy: actor,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      existingList.unshift(rec);
      count += 1;
    }
    db.hrAttendance = existingList;
    broadcastState(`Marked ${count} active staff present for ${date}`, actor);
    return res.json({ markedCount: count });
  });
  app.post("/api/hr/leaves", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: "Employee not found." });
    const fromDate = String(req.body?.fromDate || "").trim();
    const toDate = String(req.body?.toDate || fromDate).trim();
    const reason = String(req.body?.reason || "").trim();
    if (!fromDate || !reason) {
      return res.status(400).json({ error: "Leave date range and reason are required." });
    }
    const d1 = new Date(fromDate);
    const d2 = new Date(toDate);
    const diffDays = !Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1 ? Math.floor((d2.getTime() - d1.getTime()) / (1e3 * 60 * 60 * 24)) + 1 : 1;
    const leave = {
      id: `lve-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      leaveType: req.body?.leaveType || "Casual Leave",
      fromDate,
      toDate,
      days: Number(req.body?.days || diffDays),
      reason,
      status: "Pending",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.hrLeaves = [leave, ...db.hrLeaves || []];
    broadcastState(`New leave request from ${emp.name} (${leave.days}d)`, req.body?.actor || emp.name);
    return res.json(leave);
  });
  app.patch("/api/hr/leaves/:id", (req, res) => {
    const leave = (db.hrLeaves || []).find((l) => l.id === req.params.id);
    if (!leave) return res.status(404).json({ error: "Leave request not found." });
    const status = req.body?.status;
    if (status !== "Approved" && status !== "Rejected" && status !== "Pending") {
      return res.status(400).json({ error: "Invalid leave status." });
    }
    const actor = String(req.body?.actor || "HR").trim() || "HR";
    leave.status = status;
    leave.reviewedBy = actor;
    leave.reviewedDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const emp = (db.hrEmployees || []).find((e) => e.id === leave.employeeId);
    if (emp && status === "Approved") {
      const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      if (leave.fromDate <= todayIso && todayIso <= leave.toDate) {
        emp.status = "On Leave";
      }
    }
    broadcastState(`${status} leave request for ${leave.employeeName}`, actor);
    return res.json(leave);
  });
  app.post("/api/hr/payroll", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: "Employee not found." });
    const month = String(req.body?.month || "2026-11").trim();
    const workingDays = Math.max(1, Number(req.body?.workingDays || 26));
    const presentDays = Math.max(0, Math.min(workingDays, Number(req.body?.presentDays ?? workingDays)));
    const grossSalary = Math.round(emp.monthlySalary * presentDays / workingDays);
    const allowances = Math.max(0, Number(req.body?.allowances || 0));
    const deductions = Math.max(0, Number(req.body?.deductions || 0));
    const netPayable = Math.max(0, grossSalary + allowances - deductions);
    const actor = String(req.body?.actor || "HR").trim() || "HR";
    const list = db.hrPayrolls || [];
    const seq = list.length + 1;
    const monthTag = month.replace("-", "");
    const record = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      payrollNo: `BNAS-PAY-${monthTag}-${String(seq).padStart(3, "0")}`,
      month,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      designation: emp.designation,
      workingDays,
      presentDays,
      grossSalary,
      allowances,
      deductions,
      netPayable,
      paymentStatus: "Pending",
      generatedBy: actor,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.hrPayrolls = [record, ...list];
    broadcastState(`Generated payslip ${record.payrollNo} for ${emp.name}`, actor);
    return res.json(record);
  });
  app.post("/api/hr/payroll/generate-month", (req, res) => {
    const month = String(req.body?.month || "2026-11").trim();
    const workingDays = Math.max(1, Number(req.body?.workingDays || 26));
    const actor = String(req.body?.actor || "HR").trim() || "HR";
    const list = db.hrPayrolls || [];
    let generatedCount = 0;
    for (const emp of db.hrEmployees || []) {
      if (emp.status === "Inactive") continue;
      const alreadyExists = list.some(
        (p) => p.month === month && p.employeeId === emp.id
      );
      if (alreadyExists) continue;
      const monthAttendance = (db.hrAttendance || []).filter(
        (a) => a.employeeId === emp.id && a.date.startsWith(month)
      );
      const absentDays = monthAttendance.filter((a) => a.status === "Absent").length;
      const halfDays = monthAttendance.filter((a) => a.status === "Half Day").length;
      const presentDays = Math.max(0, workingDays - absentDays - halfDays * 0.5);
      const grossSalary = Math.round(emp.monthlySalary * presentDays / workingDays);
      const netPayable = grossSalary;
      const seq = list.length + 1;
      const monthTag = month.replace("-", "");
      const rec = {
        id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        payrollNo: `BNAS-PAY-${monthTag}-${String(seq).padStart(3, "0")}`,
        month,
        employeeId: emp.id,
        empCode: emp.empCode,
        employeeName: emp.name,
        department: emp.department,
        designation: emp.designation,
        workingDays,
        presentDays,
        grossSalary,
        allowances: 0,
        deductions: 0,
        netPayable,
        paymentStatus: "Pending",
        generatedBy: actor,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      list.unshift(rec);
      generatedCount += 1;
    }
    db.hrPayrolls = list;
    broadcastState(`Generated ${generatedCount} payslip(s) for ${month}`, actor);
    return res.json({ generatedCount });
  });
  app.patch("/api/hr/payroll/:id/mark-paid", (req, res) => {
    const rec = (db.hrPayrolls || []).find((p) => p.id === req.params.id);
    if (!rec) return res.status(404).json({ error: "Payroll record not found." });
    rec.paymentStatus = "Paid";
    rec.paidDate = String(req.body?.paidDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
    rec.paymentMode = String(req.body?.paymentMode || "NEFT");
    rec.referenceNo = String(req.body?.referenceNo || "").trim() || `UTR-BNAS-${Date.now().toString().slice(-6)}`;
    broadcastState(`Disbursed salary ${rec.payrollNo} to ${rec.employeeName}`, req.body?.actor || "HR");
    return res.json(rec);
  });
  app.delete("/api/hr/leaves/:id", (req, res) => {
    const idx = (db.hrLeaves || []).findIndex((l) => l.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Leave request not found." });
    const [removed] = db.hrLeaves.splice(idx, 1);
    broadcastState(
      `Withdrew leave request for ${removed.employeeName}`,
      req.body?.actor || removed.employeeName
    );
    return res.json({ deleted: true });
  });
  const ALLOWED_DUTY_VEHICLE_MODES = [
    "Two-Wheeler",
    "Four-Wheeler",
    "Company Vehicle",
    "Cab / Auto"
  ];
  const ALLOWED_DUTY_AUDIT_STATUSES = [
    "Pending Audit",
    "Verified & Approved",
    "Variance Flagged",
    "Disputed / Hold"
  ];
  const ALLOWED_WAYPOINT_SOURCES = [
    "Browser GPS",
    "Manual Check-in",
    "Site Geotag"
  ];
  const isValidCoord = (lat, lng) => {
    const nLat = Number(lat);
    const nLng = Number(lng);
    return Number.isFinite(nLat) && Number.isFinite(nLng) && nLat >= -90 && nLat <= 90 && nLng >= -180 && nLng <= 180;
  };
  const haversineKm = (lat1, lng1, lat2, lng2) => {
    const toRad = (deg) => deg * Math.PI / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };
  const computeRouteDistanceKm = (waypoints) => {
    if (!Array.isArray(waypoints) || waypoints.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < waypoints.length; i += 1) {
      const prev = waypoints[i - 1];
      const curr = waypoints[i];
      const leg = haversineKm(prev.lat, prev.lng, curr.lat, curr.lng);
      if (Number.isFinite(leg) && leg >= 0) {
        total += leg;
      }
    }
    return Math.round(total * 100) / 100;
  };
  const computeAutoAuditStatus = (gpsDistanceKm, claimedDistanceKm) => {
    if (claimedDistanceKm <= 0) return "Pending Audit";
    if (gpsDistanceKm < 0.25 && claimedDistanceKm > 2) return "Variance Flagged";
    if (gpsDistanceKm > 0) {
      const variancePct = (claimedDistanceKm - gpsDistanceKm) / gpsDistanceKm * 100;
      if (variancePct > 20) return "Variance Flagged";
    }
    return "Pending Audit";
  };
  app.post("/api/hr/duty-trips", (req, res) => {
    const body = req.body || {};
    if (body.consentGranted !== true) {
      return res.status(400).json({
        error: "Explicit staff GPS location consent is required before starting live duty tracking."
      });
    }
    const employeeId = String(body.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) {
      return res.status(404).json({ error: "Selected staff member not found." });
    }
    const dutyPurpose = String(body.dutyPurpose || "").trim().slice(0, 240);
    if (!dutyPurpose) {
      return res.status(400).json({ error: "Office duty purpose is required." });
    }
    const destinationSummary = String(body.destinationSummary || "").trim().slice(0, 240) || "Guwahati Field Duty";
    const rawMode = String(body.vehicleMode || "Two-Wheeler");
    const vehicleMode = ALLOWED_DUTY_VEHICLE_MODES.includes(rawMode) ? rawMode : "Two-Wheeler";
    const defaultRate = vehicleMode === "Two-Wheeler" ? 5 : vehicleMode === "Four-Wheeler" ? 10 : vehicleMode === "Cab / Auto" ? 18 : 0;
    const rawRate = body.fuelRatePerKm !== void 0 ? Number(body.fuelRatePerKm) : defaultRate;
    if (!Number.isFinite(rawRate) || rawRate < 0 || rawRate > 200) {
      return res.status(400).json({ error: "Fuel rate per km must be between 0 and 200." });
    }
    const lat = body.startLat !== void 0 ? Number(body.startLat) : 26.1708;
    const lng = body.startLng !== void 0 ? Number(body.startLng) : 91.7619;
    if (!isValidCoord(lat, lng)) {
      return res.status(400).json({ error: "Invalid starting GPS coordinates." });
    }
    const rawSource = String(body.startSource || "Browser GPS");
    const startSource = ALLOWED_WAYPOINT_SOURCES.includes(rawSource) ? rawSource : "Browser GPS";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || "")) ? String(body.date) : nowIso.slice(0, 10);
    let linkedConveyanceId;
    let claimedDistanceKm = Math.max(0, Number(body.claimedDistanceKm) || 0);
    let claimedAmount = Math.max(0, Number(body.claimedAmount) || 0);
    let billRefNo = String(body.billRefNo || "").trim().slice(0, 80) || void 0;
    if (body.linkedConveyanceId) {
      const cnv = (db.dailyConveyances || []).find((c) => c.id === String(body.linkedConveyanceId));
      if (cnv) {
        linkedConveyanceId = cnv.id;
        if (!claimedDistanceKm) claimedDistanceKm = cnv.distanceKm;
        if (!claimedAmount) claimedAmount = cnv.amount;
        if (!billRefNo && cnv.billRefNo) billRefNo = cnv.billRefNo;
      }
    }
    const list = db.hrDutyTrips || [];
    const seq = list.length + 1;
    const yearTag = dateStr.slice(0, 4) || "2026";
    const firstWaypoint = {
      id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      timestamp: nowIso,
      accuracyM: Number.isFinite(Number(body.accuracyM)) && Number(body.accuracyM) >= 0 ? Math.round(Number(body.accuracyM)) : void 0,
      speedKmh: Number.isFinite(Number(body.speedKmh)) && Number(body.speedKmh) >= 0 ? Math.round(Number(body.speedKmh) * 10) / 10 : 0,
      label: String(body.startLabel || "Ulubari HQ (Departure)").trim().slice(0, 120),
      source: startSource
    };
    const trip = {
      id: `trip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      tripNo: `BNAS-TRK-${yearTag}-${String(seq).padStart(3, "0")}`,
      date: dateStr,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      dutyPurpose,
      destinationSummary,
      vehicleMode,
      fuelRatePerKm: Math.round(rawRate * 100) / 100,
      status: "On Duty (Live)",
      consentGrantedAt: nowIso,
      startedAt: nowIso,
      lastPingAt: nowIso,
      waypoints: [firstWaypoint],
      gpsDistanceKm: 0,
      claimedDistanceKm: Math.round(claimedDistanceKm * 100) / 100,
      claimedAmount: Math.round(claimedAmount),
      gpsEligibleAmount: 0,
      linkedConveyanceId,
      billRefNo,
      auditStatus: "Pending Audit",
      createdBy: String(body.actor || emp.name).trim() || emp.name,
      updatedAt: nowIso
    };
    list.unshift(trip);
    db.hrDutyTrips = list;
    broadcastState(`Started live office duty tracking ${trip.tripNo} for ${emp.name}`, trip.createdBy);
    return res.status(201).json(trip);
  });
  app.post("/api/hr/duty-trips/:id/ping", (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: "Duty trip not found." });
    if (trip.status !== "On Duty (Live)") {
      return res.status(400).json({ error: "Cannot record GPS ping on a completed duty trip." });
    }
    const body = req.body || {};
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!isValidCoord(lat, lng)) {
      return res.status(400).json({ error: "Valid latitude and longitude coordinates are required." });
    }
    const rawSource = String(body.source || "Browser GPS");
    const source = ALLOWED_WAYPOINT_SOURCES.includes(rawSource) ? rawSource : "Browser GPS";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const waypoint = {
      id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      timestamp: nowIso,
      accuracyM: Number.isFinite(Number(body.accuracyM)) && Number(body.accuracyM) >= 0 ? Math.round(Number(body.accuracyM)) : void 0,
      speedKmh: Number.isFinite(Number(body.speedKmh)) && Number(body.speedKmh) >= 0 ? Math.round(Number(body.speedKmh) * 10) / 10 : void 0,
      label: String(body.label || "").trim().slice(0, 120) || void 0,
      source
    };
    trip.waypoints.push(waypoint);
    trip.lastPingAt = nowIso;
    trip.gpsDistanceKm = computeRouteDistanceKm(trip.waypoints);
    trip.gpsEligibleAmount = Math.round(trip.gpsDistanceKm * trip.fuelRatePerKm);
    trip.updatedAt = nowIso;
    broadcastState(
      `GPS checkpoint recorded for ${trip.employeeName} (${trip.gpsDistanceKm.toFixed(2)} km)`,
      String(body.actor || trip.employeeName)
    );
    return res.json(trip);
  });
  app.patch("/api/hr/duty-trips/:id/complete", (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: "Duty trip not found." });
    const body = req.body || {};
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (body.endLat !== void 0 && body.endLng !== void 0) {
      const endLat = Number(body.endLat);
      const endLng = Number(body.endLng);
      if (isValidCoord(endLat, endLng)) {
        const last = trip.waypoints[trip.waypoints.length - 1];
        const moved = !last || haversineKm(last.lat, last.lng, endLat, endLng) > 0.02;
        if (moved) {
          trip.waypoints.push({
            id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            lat: Number(endLat.toFixed(6)),
            lng: Number(endLng.toFixed(6)),
            timestamp: nowIso,
            label: String(body.endLabel || "Duty Ended").trim().slice(0, 120),
            source: "Browser GPS"
          });
        }
      }
    }
    trip.status = "Completed";
    trip.endedAt = nowIso;
    trip.lastPingAt = nowIso;
    trip.gpsDistanceKm = computeRouteDistanceKm(trip.waypoints);
    trip.gpsEligibleAmount = Math.round(trip.gpsDistanceKm * trip.fuelRatePerKm);
    if (body.claimedDistanceKm !== void 0) {
      const cd = Number(body.claimedDistanceKm);
      if (Number.isFinite(cd) && cd >= 0 && cd <= 5e3) {
        trip.claimedDistanceKm = Math.round(cd * 100) / 100;
      }
    }
    if (body.claimedAmount !== void 0) {
      const ca = Number(body.claimedAmount);
      if (Number.isFinite(ca) && ca >= 0 && ca <= 5e5) {
        trip.claimedAmount = Math.round(ca);
      }
    }
    if (body.billRefNo !== void 0) {
      trip.billRefNo = String(body.billRefNo || "").trim().slice(0, 80) || void 0;
    }
    if (body.linkedConveyanceId !== void 0) {
      const cnvId = String(body.linkedConveyanceId || "").trim();
      if (!cnvId) {
        trip.linkedConveyanceId = void 0;
      } else {
        const cnv = (db.dailyConveyances || []).find((c) => c.id === cnvId);
        if (cnv) {
          trip.linkedConveyanceId = cnv.id;
          if (!trip.claimedDistanceKm) trip.claimedDistanceKm = cnv.distanceKm;
          if (!trip.claimedAmount) trip.claimedAmount = cnv.amount;
        }
      }
    }
    trip.auditStatus = computeAutoAuditStatus(trip.gpsDistanceKm, trip.claimedDistanceKm);
    trip.updatedAt = nowIso;
    broadcastState(
      `Completed duty trip ${trip.tripNo} for ${trip.employeeName} (${trip.gpsDistanceKm.toFixed(2)} km GPS)`,
      String(body.actor || trip.employeeName)
    );
    return res.json(trip);
  });
  app.patch("/api/hr/duty-trips/:id/claim", (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: "Duty trip not found." });
    const body = req.body || {};
    if (body.linkedConveyanceId !== void 0) {
      const cnvId = String(body.linkedConveyanceId || "").trim();
      if (!cnvId) {
        trip.linkedConveyanceId = void 0;
      } else {
        const cnv = (db.dailyConveyances || []).find((c) => c.id === cnvId);
        if (!cnv) return res.status(404).json({ error: "Linked conveyance record not found." });
        trip.linkedConveyanceId = cnv.id;
        if (body.claimedDistanceKm === void 0) trip.claimedDistanceKm = cnv.distanceKm;
        if (body.claimedAmount === void 0) trip.claimedAmount = cnv.amount;
        if (body.billRefNo === void 0 && cnv.billRefNo) trip.billRefNo = cnv.billRefNo;
      }
    }
    if (body.claimedDistanceKm !== void 0) {
      const cd = Number(body.claimedDistanceKm);
      if (!Number.isFinite(cd) || cd < 0 || cd > 5e3) {
        return res.status(400).json({ error: "Claimed distance must be between 0 and 5000 km." });
      }
      trip.claimedDistanceKm = Math.round(cd * 100) / 100;
    }
    if (body.claimedAmount !== void 0) {
      const ca = Number(body.claimedAmount);
      if (!Number.isFinite(ca) || ca < 0 || ca > 5e5) {
        return res.status(400).json({ error: "Claimed amount must be between 0 and 500,000." });
      }
      trip.claimedAmount = Math.round(ca);
    }
    if (body.fuelRatePerKm !== void 0) {
      const rate = Number(body.fuelRatePerKm);
      if (Number.isFinite(rate) && rate >= 0 && rate <= 200) {
        trip.fuelRatePerKm = Math.round(rate * 100) / 100;
        trip.gpsEligibleAmount = Math.round(trip.gpsDistanceKm * trip.fuelRatePerKm);
      }
    }
    if (body.billRefNo !== void 0) {
      trip.billRefNo = String(body.billRefNo || "").trim().slice(0, 80) || void 0;
    }
    if (trip.auditStatus !== "Verified & Approved") {
      trip.auditStatus = computeAutoAuditStatus(trip.gpsDistanceKm, trip.claimedDistanceKm);
    }
    trip.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    broadcastState(
      `Updated fuel claim cross-check on ${trip.tripNo} (${trip.employeeName})`,
      String(body.actor || "HR")
    );
    return res.json(trip);
  });
  app.patch("/api/hr/duty-trips/:id/audit", (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: "Duty trip not found." });
    const body = req.body || {};
    const status = String(body.auditStatus || "");
    if (!ALLOWED_DUTY_AUDIT_STATUSES.includes(status)) {
      return res.status(400).json({ error: "Invalid audit status." });
    }
    const actor = String(body.actor || "HR Manager").trim() || "HR Manager";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (body.approvedAmount !== void 0 && body.approvedAmount !== "") {
      const approvedAmt = Number(body.approvedAmount);
      if (!Number.isFinite(approvedAmt) || approvedAmt < 0 || approvedAmt > 5e5) {
        return res.status(400).json({ error: "Approved amount must be a valid non-negative number." });
      }
      trip.approvedAmount = Math.round(approvedAmt);
    } else if (status === "Verified & Approved" && trip.approvedAmount === void 0) {
      trip.approvedAmount = trip.gpsEligibleAmount || trip.claimedAmount;
    }
    trip.auditStatus = status;
    trip.auditRemarks = String(body.auditRemarks || "").trim().slice(0, 320) || void 0;
    trip.auditedBy = actor;
    trip.auditedAt = nowIso;
    trip.updatedAt = nowIso;
    if (body.syncConveyance === true && trip.linkedConveyanceId && status === "Verified & Approved") {
      const cnv = (db.dailyConveyances || []).find((c) => c.id === trip.linkedConveyanceId);
      if (cnv && cnv.status === "Pending") {
        cnv.status = "Approved";
        cnv.approvedBy = actor;
        cnv.approvedDate = nowIso.slice(0, 10);
      }
    }
    broadcastState(
      `HR fuel audit ${status} on ${trip.tripNo} (${trip.employeeName})`,
      actor
    );
    return res.json(trip);
  });
  app.delete("/api/hr/duty-trips/:id", (req, res) => {
    const idx = (db.hrDutyTrips || []).findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Duty trip not found." });
    const [removed] = db.hrDutyTrips.splice(idx, 1);
    broadcastState(
      `Deleted duty tracking log ${removed.tripNo} (${removed.employeeName})`,
      String(req.body?.actor || "HR")
    );
    return res.json({ deleted: true });
  });
  const computeNextVoucherNo = (list, paymentMode, voucherDate, excludeId) => {
    const year = String(voucherDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 4) || "2026";
    const modeTag = paymentMode === "Bank" ? "BANK" : "CASH";
    const prefix = `BNAS/${modeTag}/${year}/`;
    let maxSl = 0;
    for (const v of list) {
      if (excludeId && v.id === excludeId) continue;
      const no = String(v.voucherNo || "");
      if (no.startsWith(prefix)) {
        const parsedSl = parseInt(no.slice(prefix.length), 10);
        if (!Number.isNaN(parsedSl) && parsedSl > maxSl) {
          maxSl = parsedSl;
        }
      }
    }
    return `${prefix}${String(maxSl + 1).padStart(3, "0")}`;
  };
  app.post("/api/employee/vouchers", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId) || (db.hrEmployees || [])[0];
    const expenseHead = String(
      req.body?.expenseHead || db.masters?.voucherExpenseHeads?.[0] || db.masters?.expenseHeads?.[0] || ""
    ).trim();
    if (!expenseHead) {
      return res.status(400).json({ error: "Select an Expenses Head from Master Registry." });
    }
    const narration = String(req.body?.narration || "").trim();
    const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
    let lineItems = rawItems.map((item, idx) => ({
      id: item.id || `vli-${Date.now()}-${idx}`,
      particulars: String(item.particulars || "").trim(),
      billRefNo: String(item.billRefNo || "").trim() || void 0,
      amount: Math.max(0, Number(item.amount || 0))
    })).filter((item) => item.particulars && item.amount > 0);
    const directAmount = Math.max(0, Number(req.body?.amount || 0));
    if (lineItems.length === 0 && directAmount > 0) {
      lineItems = [
        {
          id: `vli-${Date.now()}-0`,
          particulars: narration || expenseHead,
          amount: directAmount
        }
      ];
    }
    if (lineItems.length === 0) {
      return res.status(400).json({ error: "Enter a valid voucher amount." });
    }
    const totalAmount = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const list = db.employeeVouchers || [];
    const voucherDate = String(req.body?.voucherDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
    const actor = String(req.body?.actor || emp?.name || "Employee").trim() || "Employee";
    const allowedVoucherTypes = [
      "Petty Cash Voucher",
      "Payment Voucher",
      "Journal Voucher (Advance / Imprest)"
    ];
    const requestedType = String(req.body?.voucherType || "").trim();
    const voucherType = allowedVoucherTypes.includes(requestedType) ? requestedType : "Petty Cash Voucher";
    const paymentMode = req.body?.paymentMode === "Bank" ? "Bank" : "Cash";
    const allowedBankModes = ["UPI", "NEFT", "RTGS", "IMPS", "Cheque"];
    const rawBankMode = String(req.body?.bankMode || "").trim();
    const bankMode = paymentMode === "Bank" ? allowedBankModes.includes(rawBankMode) ? rawBankMode : "UPI" : void 0;
    const bankRefNo = paymentMode === "Bank" ? String(req.body?.bankRefNo || "").trim() : void 0;
    const bankRefDate = paymentMode === "Bank" ? String(req.body?.bankRefDate || "").trim() : void 0;
    if (paymentMode === "Bank" && (!bankRefNo || !bankRefDate)) {
      return res.status(400).json({
        error: "Cheque / NEFT / RTGS / UPI No and Date are required for Bank payment mode."
      });
    }
    const payeeName = String(req.body?.payeeName || "").trim();
    if (!payeeName) {
      return res.status(400).json({ error: "Paid To / Payee Name is required." });
    }
    const voucherNo = computeNextVoucherNo(list, paymentMode, voucherDate);
    const matchedUser = (db.masters?.users || []).find(
      (u) => u.name.toLowerCase() === actor.toLowerCase() || u.userId.toLowerCase() === String(req.body?.createdByUserId || "").trim().toLowerCase()
    );
    const createdByUserId = String(req.body?.createdByUserId || "").trim() || matchedUser?.userId || emp?.email || emp?.empCode || void 0;
    const voucher = {
      id: `vch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      voucherNo,
      voucherDate,
      voucherType,
      expenseHead,
      employeeId: emp?.id || "",
      empCode: emp?.empCode || "BNAS-STAFF",
      employeeName: emp?.name || actor,
      department: emp?.department || "Operations",
      designation: emp?.designation || "Staff",
      payeeName,
      paymentMode,
      bankMode,
      bankRefNo,
      bankRefDate,
      costCenterOrSite: String(req.body?.costCenterOrSite || "").trim() || void 0,
      lineItems,
      totalAmount,
      narration: narration || void 0,
      status: req.body?.status || "Submitted",
      createdBy: actor,
      createdByUserId,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.employeeVouchers = [voucher, ...list];
    broadcastState(`Generated voucher ${voucher.voucherNo} (${expenseHead})`, actor);
    return res.json(voucher);
  });
  app.put("/api/employee/vouchers/:id", (req, res) => {
    const list = db.employeeVouchers || [];
    const existing = list.find((v) => v.id === req.params.id);
    if (!existing) return res.status(404).json({ error: "Voucher not found." });
    if (existing.status === "Approved" || existing.status === "Paid") {
      return res.status(400).json({ error: "Approved vouchers cannot be modified." });
    }
    const expenseHead = String(req.body?.expenseHead || existing.expenseHead || "").trim();
    if (!expenseHead) {
      return res.status(400).json({ error: "Select an Expenses Head from Master Registry." });
    }
    const narration = String(req.body?.narration ?? "").trim();
    const directAmount = Math.max(0, Number(req.body?.amount || 0));
    const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
    let lineItems = rawItems.map((item, idx) => ({
      id: item.id || `vli-${Date.now()}-${idx}`,
      particulars: String(item.particulars || "").trim(),
      billRefNo: String(item.billRefNo || "").trim() || void 0,
      amount: Math.max(0, Number(item.amount || 0))
    })).filter((item) => item.particulars && item.amount > 0);
    if (lineItems.length === 0 && directAmount > 0) {
      lineItems = [
        {
          id: `vli-${Date.now()}-0`,
          particulars: narration || expenseHead,
          amount: directAmount
        }
      ];
    }
    if (lineItems.length === 0) {
      return res.status(400).json({ error: "Enter a valid voucher amount." });
    }
    const voucherDate = String(req.body?.voucherDate || existing.voucherDate);
    const allowedVoucherTypes = [
      "Petty Cash Voucher",
      "Payment Voucher",
      "Journal Voucher (Advance / Imprest)"
    ];
    const requestedType = String(req.body?.voucherType || "").trim();
    const voucherType = allowedVoucherTypes.includes(requestedType) ? requestedType : existing.voucherType;
    const paymentMode = req.body?.paymentMode === "Bank" ? "Bank" : "Cash";
    const allowedBankModes = ["UPI", "NEFT", "RTGS", "IMPS", "Cheque"];
    const rawBankMode = String(req.body?.bankMode || "").trim();
    const bankMode = paymentMode === "Bank" ? allowedBankModes.includes(rawBankMode) ? rawBankMode : "UPI" : void 0;
    const bankRefNo = paymentMode === "Bank" ? String(req.body?.bankRefNo || "").trim() : void 0;
    const bankRefDate = paymentMode === "Bank" ? String(req.body?.bankRefDate || "").trim() : void 0;
    if (paymentMode === "Bank" && (!bankRefNo || !bankRefDate)) {
      return res.status(400).json({
        error: "Cheque / NEFT / RTGS / UPI No and Date are required for Bank payment mode."
      });
    }
    const expectedPrefix = `BNAS/${paymentMode === "Bank" ? "BANK" : "CASH"}/${voucherDate.slice(0, 4) || "2026"}/`;
    const voucherNo = existing.voucherNo.startsWith(expectedPrefix) ? existing.voucherNo : computeNextVoucherNo(list, paymentMode, voucherDate, existing.id);
    const payeeName = String(req.body?.payeeName ?? existing.payeeName ?? "").trim();
    if (!payeeName) {
      return res.status(400).json({ error: "Paid To / Payee Name is required." });
    }
    const totalAmount = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const actor = String(req.body?.actor || existing.createdBy || "Staff").trim() || "Staff";
    existing.voucherNo = voucherNo;
    existing.voucherDate = voucherDate;
    existing.voucherType = voucherType;
    existing.expenseHead = expenseHead;
    existing.payeeName = payeeName;
    existing.paymentMode = paymentMode;
    existing.bankMode = bankMode;
    existing.bankRefNo = bankRefNo;
    existing.bankRefDate = bankRefDate;
    existing.lineItems = lineItems;
    existing.totalAmount = totalAmount;
    existing.narration = narration || void 0;
    broadcastState(`Modified voucher ${existing.voucherNo}`, actor);
    return res.json(existing);
  });
  app.patch("/api/employee/vouchers/:id/status", (req, res) => {
    const voucher = (db.employeeVouchers || []).find((v) => v.id === req.params.id);
    if (!voucher) return res.status(404).json({ error: "Voucher not found." });
    const status = req.body?.status;
    if (!["Draft", "Submitted", "Approved", "Paid"].includes(status)) {
      return res.status(400).json({ error: "Invalid voucher status." });
    }
    const actor = String(req.body?.actor || "Finance").trim() || "Finance";
    voucher.status = status;
    if (status === "Approved" || status === "Paid") {
      voucher.approvedBy = actor;
      voucher.approvedDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    }
    broadcastState(`Updated voucher ${voucher.voucherNo} -> ${status}`, actor);
    return res.json(voucher);
  });
  app.delete("/api/employee/vouchers/:id", (req, res) => {
    const idx = (db.employeeVouchers || []).findIndex((v) => v.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Voucher not found." });
    const [removed] = db.employeeVouchers.splice(idx, 1);
    broadcastState(`Deleted voucher ${removed.voucherNo}`, req.body?.actor || "Staff");
    return res.json({ deleted: true });
  });
  app.post("/api/employee/tour-reports", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: "Employee not found." });
    const tourTitle = String(req.body?.tourTitle || "").trim();
    const destination = String(req.body?.destination || "").trim();
    const findingsSummary = String(req.body?.findingsSummary || "").trim();
    if (!tourTitle || !destination || !findingsSummary) {
      return res.status(400).json({ error: "Tour title, destination, and visit findings summary are required." });
    }
    const travelFare = Math.max(0, Number(req.body?.travelFare || 0));
    const lodgingExpense = Math.max(0, Number(req.body?.lodgingExpense || 0));
    const foodDailyAllowance = Math.max(0, Number(req.body?.foodDailyAllowance || 0));
    const localConveyance = Math.max(0, Number(req.body?.localConveyance || 0));
    const otherExpense = Math.max(0, Number(req.body?.otherExpense || 0));
    const totalExpense = travelFare + lodgingExpense + foodDailyAllowance + localConveyance + otherExpense;
    const advanceTaken = Math.max(0, Number(req.body?.advanceTaken || 0));
    const netBalance = totalExpense - advanceTaken;
    const list = db.tourReports || [];
    const seq = list.length + 1;
    const fromDate = String(req.body?.fromDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
    const toDate = String(req.body?.toDate || fromDate);
    const year = fromDate.slice(0, 4) || "2026";
    const actor = String(req.body?.actor || emp.name).trim() || emp.name;
    const sitesVisited = Array.isArray(req.body?.sitesVisited) ? req.body.sitesVisited.map((s) => String(s).trim()).filter(Boolean) : [];
    const report = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      reportNo: `BNAS-TR-${year}-${String(seq).padStart(3, "0")}`,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      designation: emp.designation,
      tourTitle,
      destination,
      fromDate,
      fromTime: String(req.body?.fromTime || "").trim() || void 0,
      toDate,
      toTime: String(req.body?.toTime || "").trim() || void 0,
      travelMode: req.body?.travelMode || "Train",
      sitesVisited,
      clientsMet: String(req.body?.clientsMet || "").trim() || void 0,
      findingsSummary,
      actionItems: String(req.body?.actionItems || "").trim() || void 0,
      travelFare,
      lodgingExpense,
      foodDailyAllowance,
      localConveyance,
      otherExpense,
      totalExpense,
      advanceTaken,
      netBalance,
      status: "Submitted",
      createdBy: actor,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.tourReports = [report, ...list];
    broadcastState(`Generated Tour Report ${report.reportNo} (${emp.name})`, actor);
    return res.json(report);
  });
  app.patch("/api/employee/tour-reports/:id/status", (req, res) => {
    const report = (db.tourReports || []).find((t) => t.id === req.params.id);
    if (!report) return res.status(404).json({ error: "Tour report not found." });
    const status = req.body?.status;
    if (!["Submitted", "Reviewed", "Approved", "Settled"].includes(status)) {
      return res.status(400).json({ error: "Invalid tour report status." });
    }
    const actor = String(req.body?.actor || "Management").trim() || "Management";
    report.status = status;
    report.reviewedBy = actor;
    report.reviewedDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    broadcastState(`Tour Report ${report.reportNo} marked ${status}`, actor);
    return res.json(report);
  });
  app.delete("/api/employee/tour-reports/:id", (req, res) => {
    const idx = (db.tourReports || []).findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Tour report not found." });
    const [removed] = db.tourReports.splice(idx, 1);
    broadcastState(`Deleted Tour Report ${removed.reportNo}`, req.body?.actor || "Staff");
    return res.json({ deleted: true });
  });
  app.post("/api/employee/budgets", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: "Employee not found." });
    const title = String(req.body?.title || "").trim();
    if (!title) return res.status(400).json({ error: "Budget title is required." });
    const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
    const lineItems = rawItems.map((item, idx) => {
      const isDirect = item.amountMode === "direct" || Number(item.unitRate || 0) === 0 && Number(item.estimatedAmount || 0) > 0;
      const qty = isDirect ? 1 : Math.max(1, Number(item.qty || 1));
      const unitRate = isDirect ? 0 : Math.max(0, Number(item.unitRate || 0));
      const estimatedAmount = item.estimatedAmount !== void 0 && Number(item.estimatedAmount) > 0 ? Number(item.estimatedAmount) : qty * unitRate;
      const actualAmount = Math.max(0, Number(item.actualAmount || 0));
      return {
        id: item.id || `bli-${Date.now()}-${idx}`,
        head: String(item.head || "General").trim() || "General",
        particulars: String(item.particulars || "").trim(),
        amountMode: isDirect ? "direct" : "calculated",
        qty,
        unitRate,
        estimatedAmount,
        actualAmount,
        remarks: String(item.remarks || "").trim() || void 0
      };
    }).filter((item) => item.particulars && item.estimatedAmount > 0);
    if (lineItems.length === 0) {
      return res.status(400).json({ error: "Add at least one budget line item with particulars and rate or direct amount." });
    }
    const totalEstimated = lineItems.reduce((s, l) => s + l.estimatedAmount, 0);
    const totalActual = lineItems.reduce((s, l) => s + l.actualAmount, 0);
    const list = db.employeeBudgets || [];
    const seq = list.length + 1;
    const fiscalPeriod = String(
      req.body?.fiscalPeriod || (/* @__PURE__ */ new Date()).toISOString().slice(0, 7)
    ).trim();
    const year = fiscalPeriod.slice(0, 4) || "2026";
    const actor = String(req.body?.actor || emp.name).trim() || emp.name;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const preparationDate = String(
      req.body?.preparationDate || nowIso.slice(0, 10)
    ).trim();
    const budget = {
      id: `bgt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      budgetNo: `BNAS-BGT-${year}-${String(seq).padStart(3, "0")}`,
      title,
      category: req.body?.category || "Operations & Maintenance",
      fiscalPeriod,
      preparationDate,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      lineItems,
      totalEstimated,
      totalActual,
      notes: String(req.body?.notes || "").trim() || void 0,
      status: req.body?.status || "Submitted",
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    db.employeeBudgets = [budget, ...list];
    broadcastState(`Prepared budget ${budget.budgetNo} (${emp.name})`, actor);
    return res.json(budget);
  });
  app.patch("/api/employee/budgets/:id", (req, res) => {
    const budget = (db.employeeBudgets || []).find((b) => b.id === req.params.id);
    if (!budget) return res.status(404).json({ error: "Budget record not found." });
    const actor = String(req.body?.actor || "Management").trim() || "Management";
    if (Array.isArray(req.body?.lineItems)) {
      budget.lineItems = req.body.lineItems.map((item) => ({
        ...item,
        estimatedAmount: item.estimatedAmount > 0 ? item.estimatedAmount : item.qty * item.unitRate,
        actualAmount: Math.max(0, Number(item.actualAmount || 0))
      }));
      budget.totalEstimated = budget.lineItems.reduce((s, l) => s + l.estimatedAmount, 0);
      budget.totalActual = budget.lineItems.reduce((s, l) => s + l.actualAmount, 0);
    }
    if (req.body?.status) {
      budget.status = req.body.status;
      if (req.body.status === "Approved") {
        budget.approvedBy = actor;
        budget.approvedDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      }
    }
    if (req.body?.notes !== void 0) budget.notes = String(req.body.notes).trim() || void 0;
    budget.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    broadcastState(`Updated budget ${budget.budgetNo} (${budget.status})`, actor);
    return res.json(budget);
  });
  app.delete("/api/employee/budgets/:id", (req, res) => {
    const idx = (db.employeeBudgets || []).findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Budget record not found." });
    const [removed] = db.employeeBudgets.splice(idx, 1);
    broadcastState(`Deleted budget ${removed.budgetNo}`, req.body?.actor || "Staff");
    return res.json({ deleted: true });
  });
  app.post("/api/employee/conveyance", (req, res) => {
    const employeeId = String(req.body?.employeeId || "").trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: "Employee not found." });
    const fromLocation = String(req.body?.fromLocation || "").trim();
    const toLocation = String(req.body?.toLocation || "").trim();
    const purpose = String(req.body?.purpose || "").trim();
    if (!fromLocation || !toLocation || !purpose) {
      return res.status(400).json({ error: "From location, To location, and visit purpose are required." });
    }
    const distanceKm = Math.max(0, Number(req.body?.distanceKm || 0));
    const ratePerKm = Math.max(0, Number(req.body?.ratePerKm || 0));
    const rawAmount = Number(req.body?.amount || 0);
    const amount = rawAmount > 0 ? Math.round(rawAmount) : Math.round(distanceKm * ratePerKm);
    if (amount <= 0) {
      return res.status(400).json({ error: "Enter fare amount or distance \xD7 rate per km." });
    }
    const list = db.dailyConveyances || [];
    const seq = list.length + 1;
    const date = String(req.body?.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).trim();
    const year = date.slice(0, 4) || "2026";
    const actor = String(req.body?.actor || emp.name).trim() || emp.name;
    const entry = {
      id: `cnv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      entryNo: `BNAS-CNV-${year}-${String(seq).padStart(3, "0")}`,
      date,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      travelMode: req.body?.travelMode || "Two-Wheeler",
      fromLocation,
      toLocation,
      siteOrClientVisited: String(req.body?.siteOrClientVisited || "").trim() || void 0,
      purpose,
      distanceKm,
      ratePerKm,
      amount,
      billRefNo: String(req.body?.billRefNo || "").trim() || void 0,
      status: "Pending",
      createdBy: actor,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.dailyConveyances = [entry, ...list];
    broadcastState(`Logged conveyance ${entry.entryNo} (Rs ${entry.amount})`, actor);
    return res.json(entry);
  });
  app.patch("/api/employee/conveyance/:id/status", (req, res) => {
    const entry = (db.dailyConveyances || []).find((c) => c.id === req.params.id);
    if (!entry) return res.status(404).json({ error: "Conveyance entry not found." });
    const status = req.body?.status;
    if (!["Pending", "Approved", "Reimbursed"].includes(status)) {
      return res.status(400).json({ error: "Invalid conveyance status." });
    }
    const actor = String(req.body?.actor || "Finance").trim() || "Finance";
    entry.status = status;
    if (status === "Approved" || status === "Reimbursed") {
      entry.approvedBy = actor;
      entry.approvedDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    }
    broadcastState(`Conveyance ${entry.entryNo} -> ${status}`, actor);
    return res.json(entry);
  });
  app.delete("/api/employee/conveyance/:id", (req, res) => {
    const idx = (db.dailyConveyances || []).findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Conveyance entry not found." });
    const [removed] = db.dailyConveyances.splice(idx, 1);
    broadcastState(`Deleted conveyance ${removed.entryNo}`, req.body?.actor || "Staff");
    return res.json({ deleted: true });
  });
  const ALLOWED_LIABILITY_CATEGORIES = [
    "Other Creditors",
    "Payable Against Materials",
    "Payable Against Rent",
    "Worker (Jobs)",
    "VENDORS",
    "Operational & Other Payables"
  ];
  const ALLOWED_LIABILITY_PAY_STATUSES = [
    "Pending",
    "Approved",
    "Part Approved",
    "Hold",
    "Paid"
  ];
  const sanitizeLiabilityItems = (rawItems) => {
    if (!Array.isArray(rawItems)) return [];
    return rawItems.map((raw, idx) => {
      const obj = raw && typeof raw === "object" ? raw : {};
      const partyName = String(obj.partyName || "").trim();
      if (!partyName) return null;
      const rawCat = String(obj.category || "").trim();
      const category = ALLOWED_LIABILITY_CATEGORIES.includes(rawCat) ? rawCat : "VENDORS";
      const amountPayable = Number(obj.amountPayable);
      const rawApproved = obj.amountApproved;
      const amountApproved = rawApproved === null || rawApproved === void 0 || rawApproved === "" ? null : Number.isFinite(Number(rawApproved)) ? Number(Number(rawApproved).toFixed(2)) : null;
      const rawStatus = String(obj.paymentStatus || "").trim();
      const paymentStatus = ALLOWED_LIABILITY_PAY_STATUSES.includes(
        rawStatus
      ) ? rawStatus : amountApproved !== null && amountApproved > 0 ? "Approved" : "Pending";
      return {
        id: String(obj.id || `li-${Date.now()}-${idx}`),
        category,
        partyName,
        amountPayable: Number.isFinite(amountPayable) ? Number(amountPayable.toFixed(2)) : 0,
        amountApproved,
        remarks: String(obj.remarks || "").trim(),
        paymentStatus,
        approvedBy: obj.approvedBy ? String(obj.approvedBy) : void 0,
        approvedAt: obj.approvedAt ? String(obj.approvedAt) : void 0
      };
    }).filter((it) => it !== null);
  };
  app.post("/api/liability-sheets", (req, res) => {
    if (!Array.isArray(db.liabilitySheets)) db.liabilitySheets = [];
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const asOnDate = String(req.body?.asOnDate || "").trim();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(asOnDate)) {
      return res.status(400).json({ error: "Valid Updated As On Date (YYYY-MM-DD) is required." });
    }
    const actor = String(req.body?.actor || "Accounts Desk").trim() || "Accounts Desk";
    const yr = asOnDate.slice(0, 4);
    const existingCount = db.liabilitySheets.filter(
      (s) => String(s.sheetNo || "").startsWith(`BNAS-LIAB-${yr}-`)
    ).length;
    const sheetNo = `BNAS-LIAB-${yr}-${String(existingCount + 1).padStart(3, "0")}`;
    let items = [];
    if (req.body?.cloneFromId) {
      const source = db.liabilitySheets.find((s) => s.id === String(req.body.cloneFromId));
      if (source) {
        items = source.items.map((it, idx) => ({
          ...it,
          id: `li-${Date.now()}-${idx}`,
          amountApproved: null,
          paymentStatus: "Pending",
          approvedBy: void 0,
          approvedAt: void 0
        }));
      }
    } else if (Array.isArray(req.body?.items)) {
      items = sanitizeLiabilityItems(req.body.items);
    }
    const status = req.body?.status === "Submitted to Management" ? "Submitted to Management" : "Draft";
    const newSheet = {
      id: `liab-${Date.now()}`,
      sheetNo,
      asOnDate,
      title: String(req.body?.title || "TOTAL LIABILITIES LIST").trim() || "TOTAL LIABILITIES LIST",
      status,
      items,
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
      submittedToManagementAt: status === "Submitted to Management" ? nowIso : void 0,
      submittedToManagementBy: status === "Submitted to Management" ? actor : void 0
    };
    db.liabilitySheets.unshift(newSheet);
    broadcastState(
      `Created Total Liabilities List ${sheetNo} as on ${asOnDate}`,
      actor
    );
    return res.json(newSheet);
  });
  app.put("/api/liability-sheets/:id", (req, res) => {
    const sheet = (db.liabilitySheets || []).find((s) => s.id === req.params.id);
    if (!sheet) return res.status(404).json({ error: "Total Liability List not found." });
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const actor = String(req.body?.actor || "Accounts Desk").trim() || "Accounts Desk";
    if (req.body?.asOnDate !== void 0) {
      const nextDate = String(req.body.asOnDate || "").trim();
      if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(nextDate)) {
        return res.status(400).json({ error: "Valid Updated As On Date (YYYY-MM-DD) is required." });
      }
      sheet.asOnDate = nextDate;
    }
    if (req.body?.title !== void 0) {
      sheet.title = String(req.body.title || "").trim() || "TOTAL LIABILITIES LIST";
    }
    if (Array.isArray(req.body?.items)) {
      sheet.items = sanitizeLiabilityItems(req.body.items);
    }
    if (req.body?.status === "Draft" || req.body?.status === "Submitted to Management" || req.body?.status === "Management Approved") {
      sheet.status = req.body.status;
      if (req.body.status === "Submitted to Management") {
        sheet.submittedToManagementAt = nowIso;
        sheet.submittedToManagementBy = actor;
      }
    }
    sheet.updatedBy = actor;
    sheet.updatedAt = nowIso;
    broadcastState(
      `Updated Total Liabilities List ${sheet.sheetNo} (As on ${sheet.asOnDate})`,
      actor
    );
    return res.json(sheet);
  });
  app.patch("/api/liability-sheets/:id/management-approval", (req, res) => {
    const sheet = (db.liabilitySheets || []).find((s) => s.id === req.params.id);
    if (!sheet) return res.status(404).json({ error: "Total Liability List not found." });
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const actor = String(req.body?.actor || "Management").trim() || "Management";
    const approvals = Array.isArray(req.body?.approvals) ? req.body.approvals : [];
    const approvalById = /* @__PURE__ */ new Map();
    for (const a of approvals) {
      const id = String(a?.id || "").trim();
      if (id) approvalById.set(id, a);
    }
    sheet.items = sheet.items.map((it) => {
      const patch = approvalById.get(it.id);
      if (!patch) return it;
      const rawApproved = patch.amountApproved;
      const nextApproved = rawApproved === null || rawApproved === void 0 || rawApproved === "" ? null : Number.isFinite(Number(rawApproved)) ? Number(Number(rawApproved).toFixed(2)) : it.amountApproved;
      const rawStatusStr = String(patch.paymentStatus || "").trim();
      const isAllowedStatus = ALLOWED_LIABILITY_PAY_STATUSES.includes(
        rawStatusStr
      );
      let nextStatus = isAllowedStatus ? rawStatusStr : it.paymentStatus || "Pending";
      if (!rawStatusStr || !isAllowedStatus) {
        if (nextApproved === null) nextStatus = "Pending";
        else if (Math.abs(nextApproved - it.amountPayable) < 0.01 && nextApproved !== 0)
          nextStatus = "Approved";
        else if (nextApproved > 0) nextStatus = "Part Approved";
      }
      const nextRemarks = patch.remarks !== void 0 ? String(patch.remarks || "").trim() : it.remarks;
      return {
        ...it,
        amountApproved: nextApproved,
        paymentStatus: nextStatus,
        remarks: nextRemarks,
        approvedBy: nextApproved !== null ? actor : void 0,
        approvedAt: nextApproved !== null ? nowIso : void 0
      };
    });
    if (req.body?.managementNotes !== void 0) {
      sheet.managementNotes = String(req.body.managementNotes || "").trim();
    }
    sheet.managementReviewedBy = actor;
    sheet.managementReviewedAt = nowIso;
    if (req.body?.markApproved === true) {
      sheet.status = "Management Approved";
    } else if (sheet.status === "Draft") {
      sheet.status = "Submitted to Management";
    }
    sheet.updatedBy = actor;
    sheet.updatedAt = nowIso;
    broadcastState(
      `Management updated approvals on ${sheet.sheetNo} (As on ${sheet.asOnDate})`,
      actor
    );
    return res.json(sheet);
  });
  app.delete("/api/liability-sheets/:id", (req, res) => {
    const idx = (db.liabilitySheets || []).findIndex((s) => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: "Total Liability List not found." });
    const [removed] = db.liabilitySheets.splice(idx, 1);
    broadcastState(`Deleted Total Liabilities List ${removed.sheetNo}`, req.body?.actor || "Finance");
    return res.json({ deleted: true });
  });
  const sanitizeBankReconLines = (raw, prefix) => {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 200).map((item, idx) => {
      const obj = item || {};
      const particulars = String(obj.particulars || "").trim().slice(0, 200);
      const amount = Number(obj.amount);
      const date = String(obj.date || "").trim().slice(0, 40);
      const chequeNo = String(obj.chequeNo || "").trim().slice(0, 60);
      const remarks = String(obj.remarks || "").trim().slice(0, 240);
      if (!particulars && (!Number.isFinite(amount) || amount === 0)) return null;
      return {
        id: String(obj.id || `${prefix}-${Date.now()}-${idx}`).slice(0, 80),
        date,
        particulars: particulars || "Entry",
        chequeNo,
        amount: Number.isFinite(amount) ? Number(amount.toFixed(2)) : 0,
        remarks,
        highlightBlue: Boolean(obj.highlightBlue)
      };
    }).filter((x) => x !== null);
  };
  const sanitizeBankAccounts = (raw) => {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 30).map((item, idx) => {
      const obj = item || {};
      const bankTitle = String(obj.bankTitle || "").trim().slice(0, 120);
      const accountNo = String(obj.accountNo || "").trim().slice(0, 60);
      if (!bankTitle && !accountNo) return null;
      const accountType = obj.accountType === "OD" ? "OD" : "CURRENT";
      const odLimitRaw = Number(obj.odLimitAmount);
      const bankBalRaw = Number(obj.bankBalanceAmount);
      return {
        id: String(obj.id || `ba-${Date.now()}-${idx}`).slice(0, 80),
        bankTitle: bankTitle || `BANK ACCOUNT ${idx + 1}`,
        accountNo,
        accountType,
        odDateLabel: String(obj.odDateLabel || "").trim().slice(0, 40),
        odParticulars: String(obj.odParticulars || (accountType === "OD" ? "OD BALANCE" : "")).trim().slice(0, 180),
        odLimitAmount: accountType === "OD" && Number.isFinite(odLimitRaw) ? Number(odLimitRaw.toFixed(2)) : 0,
        odRemarks: String(obj.odRemarks || "").trim().slice(0, 200),
        bankParticulars: String(
          obj.bankParticulars || (accountType === "OD" ? "BALANCE AS PER BANK = UTILIZE" : "BALANCE")
        ).trim().slice(0, 180) || "BALANCE",
        bankBalanceAmount: Number.isFinite(bankBalRaw) ? Number(bankBalRaw.toFixed(2)) : 0,
        bankRemarks: String(obj.bankRemarks || "").trim().slice(0, 200),
        chequesIssued: sanitizeBankReconLines(obj.chequesIssued, `ci-${idx}`),
        chequesDeposited: sanitizeBankReconLines(obj.chequesDeposited, `cd-${idx}`)
      };
    }).filter((x) => x !== null);
  };
  app.post("/api/bank-balance-reports", (req, res) => {
    if (!Array.isArray(db.bankBalanceReports)) db.bankBalanceReports = [];
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const asOnDate = String(req.body?.asOnDate || "").trim();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(asOnDate)) {
      return res.status(400).json({ error: "Valid As On Date (YYYY-MM-DD) is required." });
    }
    const actor = String(req.body?.actor || "Accounts Desk").trim().slice(0, 100) || "Accounts Desk";
    const yr = asOnDate.slice(0, 4);
    let maxSeq = 0;
    for (const r of db.bankBalanceReports) {
      const m = new RegExp(`^BNAS-BANK-${yr}-(\\d+)$`).exec(String(r.reportNo || ""));
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const reportNo = `BNAS-BANK-${yr}-${String(maxSeq + 1).padStart(3, "0")}`;
    let accounts = [];
    if (req.body?.cloneFromId) {
      const source = db.bankBalanceReports.find(
        (r) => r.id === String(req.body.cloneFromId)
      );
      if (source) {
        const keepPendingCheques = req.body?.keepPendingCheques !== false;
        accounts = source.accounts.map((acc, idx) => ({
          ...acc,
          id: `ba-${Date.now()}-${idx}`,
          chequesIssued: keepPendingCheques ? acc.chequesIssued.map((ci, cIdx) => ({
            ...ci,
            id: `ci-${Date.now()}-${idx}-${cIdx}`
          })) : [],
          chequesDeposited: keepPendingCheques ? acc.chequesDeposited.map((cd, cIdx) => ({
            ...cd,
            id: `cd-${Date.now()}-${idx}-${cIdx}`
          })) : []
        }));
      }
    } else if (Array.isArray(req.body?.accounts)) {
      accounts = sanitizeBankAccounts(req.body.accounts);
    }
    if (accounts.length === 0) {
      accounts = createInitialDatabase().bankBalanceReports[0].accounts.map((acc, idx) => ({
        ...acc,
        id: `ba-${Date.now()}-${idx}`,
        bankBalanceAmount: 0,
        chequesIssued: [],
        chequesDeposited: []
      }));
    }
    const status = req.body?.status === "Submitted to Management" ? "Submitted to Management" : "Draft";
    const newReport = {
      id: `bank-${Date.now()}`,
      reportNo,
      asOnDate,
      status,
      accounts,
      financeNotes: String(req.body?.financeNotes || "").trim().slice(0, 500),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
      submittedToManagementBy: status === "Submitted to Management" ? actor : void 0,
      submittedToManagementAt: status === "Submitted to Management" ? nowIso : void 0
    };
    db.bankBalanceReports.unshift(newReport);
    broadcastState(
      `Created Bank Balance Report ${reportNo} as on ${asOnDate}`,
      actor
    );
    return res.json(newReport);
  });
  app.put("/api/bank-balance-reports/:id", (req, res) => {
    const report = (db.bankBalanceReports || []).find((r) => r.id === req.params.id);
    if (!report) {
      return res.status(404).json({ error: "Bank Balance Report not found." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const actor = String(req.body?.actor || "Accounts Desk").trim().slice(0, 100) || "Accounts Desk";
    if (req.body?.asOnDate !== void 0) {
      const nextDate = String(req.body.asOnDate || "").trim();
      if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(nextDate)) {
        return res.status(400).json({ error: "Valid As On Date (YYYY-MM-DD) is required." });
      }
      report.asOnDate = nextDate;
    }
    if (Array.isArray(req.body?.accounts)) {
      report.accounts = sanitizeBankAccounts(req.body.accounts);
    }
    if (req.body?.financeNotes !== void 0) {
      report.financeNotes = String(req.body.financeNotes || "").trim().slice(0, 500);
    }
    if (req.body?.status === "Draft" || req.body?.status === "Submitted to Management" || req.body?.status === "Management Reviewed") {
      report.status = req.body.status;
      if (req.body.status === "Submitted to Management") {
        report.submittedToManagementBy = actor;
        report.submittedToManagementAt = nowIso;
      }
    }
    report.updatedBy = actor;
    report.updatedAt = nowIso;
    broadcastState(
      `Updated Bank Balance Report ${report.reportNo} (As on ${report.asOnDate})`,
      actor
    );
    return res.json(report);
  });
  app.patch("/api/bank-balance-reports/:id/management-review", (req, res) => {
    const report = (db.bankBalanceReports || []).find((r) => r.id === req.params.id);
    if (!report) {
      return res.status(404).json({ error: "Bank Balance Report not found." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const actor = String(req.body?.actor || "Management").trim().slice(0, 100) || "Management";
    if (req.body?.managementNotes !== void 0) {
      report.managementNotes = String(req.body.managementNotes || "").trim().slice(0, 500);
    }
    report.managementReviewedBy = actor;
    report.managementReviewedAt = nowIso;
    if (req.body?.markReviewed !== false) {
      report.status = "Management Reviewed";
    }
    report.updatedBy = actor;
    report.updatedAt = nowIso;
    broadcastState(
      `Management reviewed Bank Balance Report ${report.reportNo} (As on ${report.asOnDate})`,
      actor
    );
    return res.json(report);
  });
  app.delete("/api/bank-balance-reports/:id", (req, res) => {
    const idx = (db.bankBalanceReports || []).findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Bank Balance Report not found." });
    }
    const [removed] = db.bankBalanceReports.splice(idx, 1);
    broadcastState(
      `Deleted Bank Balance Report ${removed.reportNo}`,
      String(req.body?.actor || "Finance").trim().slice(0, 100) || "Finance"
    );
    return res.json({ deleted: true });
  });
  const ALLOWED_ELEC_MODES = [
    "LUMPSUM PAYMENT",
    "AS PER METER READING",
    "OWN BILL PAYMENT",
    "EMERGENCY PAYMENT"
  ];
  const ALLOWED_ELEC_STATUSES = [
    "Paid",
    "Pending",
    "Partially Paid"
  ];
  const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const toNonNegNumber = (val, fallback = 0) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.round(n * 100) / 100;
  };
  const nextElectricityEntryNo = (billingMonth) => {
    const ym = billingMonth.replace("-", "");
    let maxSeq = 0;
    for (const r of db.hoardingElectricityExpenses || []) {
      if (r.billingMonth === billingMonth) {
        const m = String(r.entryNo || "").match(/(\d+)$/);
        if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
      }
    }
    return `BNAS-ELEC-${ym}-${String(maxSeq + 1).padStart(3, "0")}`;
  };
  const resolveElectricityComputation = (mode, raw) => {
    if (mode === "LUMPSUM PAYMENT") {
      const lumpsum = toNonNegNumber(
        raw.lumpsumAmount !== void 0 ? raw.lumpsumAmount : raw.amount,
        0
      );
      return {
        lumpsumAmount: lumpsum,
        openingMeterReading: void 0,
        closingMeterReading: void 0,
        unitsConsumed: void 0,
        ratePerUnit: void 0,
        billNo: void 0,
        billDate: void 0,
        amount: lumpsum
      };
    }
    if (mode === "AS PER METER READING") {
      const opening = toNonNegNumber(raw.openingMeterReading, 0);
      const closing = toNonNegNumber(raw.closingMeterReading, 0);
      const units = closing >= opening ? Math.round((closing - opening) * 100) / 100 : 0;
      const rate = toNonNegNumber(raw.ratePerUnit, 0);
      const computedAmount = Math.round(units * rate * 100) / 100;
      return {
        lumpsumAmount: void 0,
        openingMeterReading: opening,
        closingMeterReading: closing,
        unitsConsumed: units,
        ratePerUnit: rate,
        billNo: void 0,
        billDate: void 0,
        amount: computedAmount
      };
    }
    if (mode === "OWN BILL PAYMENT") {
      const amt2 = toNonNegNumber(raw.amount, 0);
      const rawBillDate = String(raw.billDate || "").trim();
      return {
        lumpsumAmount: void 0,
        openingMeterReading: void 0,
        closingMeterReading: void 0,
        unitsConsumed: void 0,
        ratePerUnit: void 0,
        billNo: String(raw.billNo || "").trim().slice(0, 60),
        billDate: ISO_DATE_RE.test(rawBillDate) ? rawBillDate : "",
        amount: amt2
      };
    }
    const amt = toNonNegNumber(raw.amount, 0);
    return {
      lumpsumAmount: void 0,
      openingMeterReading: void 0,
      closingMeterReading: void 0,
      unitsConsumed: void 0,
      ratePerUnit: void 0,
      billNo: String(raw.billNo || "").trim().slice(0, 60) || void 0,
      billDate: void 0,
      amount: amt
    };
  };
  app.post("/api/operations/electricity-expenses", (req, res) => {
    if (!Array.isArray(db.hoardingElectricityExpenses)) {
      db.hoardingElectricityExpenses = [];
    }
    const body = req.body || {};
    const billingMonth = String(body.billingMonth || "").trim();
    if (!MONTH_KEY_RE.test(billingMonth)) {
      return res.status(400).json({ error: "Valid Billing Month (YYYY-MM) is required." });
    }
    const mode = String(body.mode || "").trim();
    if (!ALLOWED_ELEC_MODES.includes(mode)) {
      return res.status(400).json({ error: "Invalid electricity payment mode selected." });
    }
    const siteId = String(body.siteId || "").trim();
    const site = db.inventory.find((s) => s.id === siteId);
    if (!site) {
      return res.status(404).json({ error: "Selected hoarding site not found in inventory." });
    }
    if (mode === "AS PER METER READING") {
      const opening = toNonNegNumber(body.openingMeterReading, 0);
      const closing = toNonNegNumber(body.closingMeterReading, 0);
      if (closing > 0 && closing < opening) {
        return res.status(400).json({ error: "Closing meter reading cannot be less than opening meter reading." });
      }
    }
    const paymentStatusRaw = String(body.paymentStatus || "Pending").trim();
    const paymentStatus = ALLOWED_ELEC_STATUSES.includes(paymentStatusRaw) ? paymentStatusRaw : "Pending";
    const rawPaidAsOn = String(body.paidAsOn || "").trim();
    const paidAsOn = paymentStatus === "Pending" ? "" : ISO_DATE_RE.test(rawPaidAsOn) ? rawPaidAsOn : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const calc = resolveElectricityComputation(mode, body);
    const actor = String(body.actor || body.createdBy || "Operations").trim().slice(0, 100) || "Operations";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      id: `elec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entryNo: nextElectricityEntryNo(billingMonth),
      billingMonth,
      siteId: site.id,
      siteCode: site.code,
      siteLocation: site.location,
      siteState: site.state,
      siteZone: site.zone,
      illuminationType: site.type || "Frontlit",
      ownership: String(site.ownership || "BNAS"),
      landlordName: site.landlordName || "N/A",
      consumerNo: String(body.consumerNo || "").trim().slice(0, 60),
      mode,
      ...calc,
      paymentStatus,
      paidAsOn,
      paymentMode: String(body.paymentMode || "").trim().slice(0, 40),
      paymentRef: String(body.paymentRef || "").trim().slice(0, 80),
      remarks: String(body.remarks || "").trim().slice(0, 300),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso
    };
    db.hoardingElectricityExpenses.unshift(record);
    broadcastState(
      `Recorded electricity expense ${record.entryNo} for ${site.code} (${billingMonth})`,
      actor
    );
    return res.status(201).json(record);
  });
  app.put("/api/operations/electricity-expenses/:id", (req, res) => {
    if (!Array.isArray(db.hoardingElectricityExpenses)) {
      db.hoardingElectricityExpenses = [];
    }
    const existing = db.hoardingElectricityExpenses.find((r) => r.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Electricity expense record not found." });
    }
    const body = req.body || {};
    const mode = String(body.mode || existing.mode).trim();
    if (!ALLOWED_ELEC_MODES.includes(mode)) {
      return res.status(400).json({ error: "Invalid electricity payment mode." });
    }
    if (mode === "AS PER METER READING") {
      const opening = toNonNegNumber(
        body.openingMeterReading !== void 0 ? body.openingMeterReading : existing.openingMeterReading,
        0
      );
      const closing = toNonNegNumber(
        body.closingMeterReading !== void 0 ? body.closingMeterReading : existing.closingMeterReading,
        0
      );
      if (closing > 0 && closing < opening) {
        return res.status(400).json({ error: "Closing meter reading cannot be less than opening meter reading." });
      }
    }
    const paymentStatusRaw = String(
      body.paymentStatus !== void 0 ? body.paymentStatus : existing.paymentStatus
    ).trim();
    const paymentStatus = ALLOWED_ELEC_STATUSES.includes(paymentStatusRaw) ? paymentStatusRaw : existing.paymentStatus;
    const rawPaidAsOn = String(
      body.paidAsOn !== void 0 ? body.paidAsOn : existing.paidAsOn || ""
    ).trim();
    const paidAsOn = paymentStatus === "Pending" ? "" : ISO_DATE_RE.test(rawPaidAsOn) ? rawPaidAsOn : existing.paidAsOn || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const calc = resolveElectricityComputation(mode, {
      lumpsumAmount: body.lumpsumAmount !== void 0 ? body.lumpsumAmount : existing.lumpsumAmount,
      openingMeterReading: body.openingMeterReading !== void 0 ? body.openingMeterReading : existing.openingMeterReading,
      closingMeterReading: body.closingMeterReading !== void 0 ? body.closingMeterReading : existing.closingMeterReading,
      ratePerUnit: body.ratePerUnit !== void 0 ? body.ratePerUnit : existing.ratePerUnit,
      billNo: body.billNo !== void 0 ? body.billNo : existing.billNo,
      billDate: body.billDate !== void 0 ? body.billDate : existing.billDate,
      amount: body.amount !== void 0 ? body.amount : existing.amount
    });
    const actor = String(body.actor || "Operations").trim().slice(0, 100) || "Operations";
    existing.mode = mode;
    existing.lumpsumAmount = calc.lumpsumAmount;
    existing.openingMeterReading = calc.openingMeterReading;
    existing.closingMeterReading = calc.closingMeterReading;
    existing.unitsConsumed = calc.unitsConsumed;
    existing.ratePerUnit = calc.ratePerUnit;
    existing.billNo = calc.billNo;
    existing.billDate = calc.billDate;
    existing.amount = calc.amount;
    if (body.consumerNo !== void 0) {
      existing.consumerNo = String(body.consumerNo || "").trim().slice(0, 60);
    }
    existing.paymentStatus = paymentStatus;
    existing.paidAsOn = paidAsOn;
    if (body.paymentMode !== void 0) {
      existing.paymentMode = String(body.paymentMode || "").trim().slice(0, 40);
    }
    if (body.paymentRef !== void 0) {
      existing.paymentRef = String(body.paymentRef || "").trim().slice(0, 80);
    }
    if (body.remarks !== void 0) {
      existing.remarks = String(body.remarks || "").trim().slice(0, 300);
    }
    existing.updatedBy = actor;
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    broadcastState(
      `Updated electricity expense ${existing.entryNo} for ${existing.siteCode}`,
      actor
    );
    return res.json(existing);
  });
  app.post("/api/operations/electricity-expenses/carry-forward", (req, res) => {
    if (!Array.isArray(db.hoardingElectricityExpenses)) {
      db.hoardingElectricityExpenses = [];
    }
    const body = req.body || {};
    const targetMonth = String(body.targetMonth || "").trim();
    const sourceMonth = String(body.sourceMonth || "").trim();
    if (!MONTH_KEY_RE.test(targetMonth) || !MONTH_KEY_RE.test(sourceMonth)) {
      return res.status(400).json({ error: "Valid sourceMonth and targetMonth (YYYY-MM) are required." });
    }
    const actor = String(body.actor || "Operations").trim().slice(0, 100) || "Operations";
    const sourceRecords = db.hoardingElectricityExpenses.filter(
      (r) => r.billingMonth === sourceMonth && r.mode !== "EMERGENCY PAYMENT"
    );
    const existingTargetSites = new Set(
      db.hoardingElectricityExpenses.filter((r) => r.billingMonth === targetMonth && r.mode !== "EMERGENCY PAYMENT").map((r) => r.siteId)
    );
    const created = [];
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const seenSourceSite = /* @__PURE__ */ new Set();
    for (const src of sourceRecords) {
      if (existingTargetSites.has(src.siteId) || seenSourceSite.has(src.siteId)) continue;
      seenSourceSite.add(src.siteId);
      const site = db.inventory.find((s) => s.id === src.siteId);
      if (!site) continue;
      const isMeter = src.mode === "AS PER METER READING";
      const isLumpsum = src.mode === "LUMPSUM PAYMENT";
      const openingFromPrev = isMeter ? toNonNegNumber(src.closingMeterReading ?? src.openingMeterReading ?? 0, 0) : void 0;
      const rec = {
        id: `elec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entryNo: nextElectricityEntryNo(targetMonth),
        billingMonth: targetMonth,
        siteId: site.id,
        siteCode: site.code,
        siteLocation: site.location,
        siteState: site.state,
        siteZone: site.zone,
        illuminationType: site.type || src.illuminationType,
        ownership: String(site.ownership || src.ownership),
        landlordName: site.landlordName || src.landlordName,
        consumerNo: src.consumerNo || "",
        mode: src.mode,
        lumpsumAmount: isLumpsum ? toNonNegNumber(src.lumpsumAmount ?? src.amount, 0) : void 0,
        openingMeterReading: openingFromPrev,
        closingMeterReading: void 0,
        unitsConsumed: isMeter ? 0 : void 0,
        ratePerUnit: isMeter ? toNonNegNumber(src.ratePerUnit, 0) : void 0,
        billNo: void 0,
        billDate: void 0,
        amount: isLumpsum ? toNonNegNumber(src.lumpsumAmount ?? src.amount, 0) : 0,
        paymentStatus: "Pending",
        paidAsOn: "",
        paymentMode: src.paymentMode || "",
        paymentRef: "",
        remarks: isMeter ? `Carried forward from ${sourceMonth} (Opening = prev closing ${openingFromPrev})` : `Carried forward from ${sourceMonth}`,
        createdBy: actor,
        createdAt: nowIso,
        updatedBy: actor,
        updatedAt: nowIso
      };
      db.hoardingElectricityExpenses.unshift(rec);
      created.push(rec);
    }
    if (created.length > 0) {
      broadcastState(
        `Carried forward ${created.length} hoarding electricity entries from ${sourceMonth} to ${targetMonth}`,
        actor
      );
    }
    return res.json({ count: created.length, records: created });
  });
  app.delete("/api/operations/electricity-expenses/:id", (req, res) => {
    const idx = (db.hoardingElectricityExpenses || []).findIndex(
      (r) => r.id === req.params.id
    );
    if (idx === -1) {
      return res.status(404).json({ error: "Electricity expense record not found." });
    }
    const [removed] = db.hoardingElectricityExpenses.splice(idx, 1);
    const actor = String(req.body?.actor || "Operations").trim().slice(0, 100) || "Operations";
    broadcastState(
      `Deleted electricity expense ${removed.entryNo} (${removed.siteCode})`,
      actor
    );
    return res.json({ deleted: true });
  });
  const ALLOWED_CALC_TEMPLATES = [
    "General Working",
    "Campaign P&L",
    "Cash Flow Working",
    "New Site Capex ROI"
  ];
  const ALLOWED_CALC_OPS = ["ADD", "LESS", "INFO"];
  const sanitizeCalcRows = (rawRows) => {
    if (!Array.isArray(rawRows)) return [];
    return rawRows.slice(0, 250).map((item, idx) => {
      const r = item && typeof item === "object" ? item : {};
      const rawOp = String(r.operation || "ADD").trim().toUpperCase();
      const operation = ALLOWED_CALC_OPS.includes(rawOp) ? rawOp : "ADD";
      const qtyNum = Number(r.quantity);
      const quantity = Number.isFinite(qtyNum) && qtyNum >= 0 ? Math.round(qtyNum * 1e3) / 1e3 : 1;
      const rateNum = Number(r.rate);
      const rate = Number.isFinite(rateNum) ? Math.round(rateNum * 100) / 100 : 0;
      const gstNum = Number(r.gstPercent);
      const gstPercent = Number.isFinite(gstNum) && gstNum >= 0 && gstNum <= 100 ? Math.round(gstNum * 100) / 100 : 0;
      const baseAmount = Math.round(quantity * rate * 100) / 100;
      const gstAmount = Math.round(baseAmount * gstPercent / 100 * 100) / 100;
      const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100;
      return {
        id: String(r.id || "").trim().slice(0, 60) || `dcr-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        section: String(r.section || "General").trim().slice(0, 80) || "General",
        particulars: String(r.particulars || "").trim().slice(0, 220),
        operation,
        quantity,
        unitLabel: String(r.unitLabel || "").trim().slice(0, 30),
        rate,
        gstPercent,
        baseAmount,
        gstAmount,
        totalAmount,
        remarks: String(r.remarks || "").trim().slice(0, 240)
      };
    });
  };
  const nextDirectorCalcSheetNo = (sheetDate) => {
    const yr = (sheetDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 4);
    let maxSeq = 0;
    for (const s of db.directorCalculationSheets || []) {
      const m = String(s.sheetNo || "").match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    return `DIR-CALC-${yr}-${String(maxSeq + 1).padStart(3, "0")}`;
  };
  app.post("/api/management/calculation-sheets", (req, res) => {
    if (!Array.isArray(db.directorCalculationSheets)) {
      db.directorCalculationSheets = [];
    }
    const body = req.body || {};
    const title = String(body.title || "").trim().slice(0, 160);
    if (!title) {
      return res.status(400).json({ error: "Calculation Sheet title is required." });
    }
    const rawDate = String(body.sheetDate || "").trim();
    const sheetDate = ISO_DATE_RE.test(rawDate) ? rawDate : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const rawTpl = String(body.templateType || "General Working").trim();
    const templateType = ALLOWED_CALC_TEMPLATES.includes(rawTpl) ? rawTpl : "General Working";
    const status = body.status === "Finalized" ? "Finalized" : "Working";
    const rawTds = Number(body.tdsPercent ?? 0);
    const tdsPercent = Number.isFinite(rawTds) && rawTds >= 0 && rawTds <= 50 ? Math.round(rawTds * 100) / 100 : 0;
    const actor = String(body.actor || "Managing Director").trim().slice(0, 100) || "Managing Director";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      id: `dcalc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sheetNo: nextDirectorCalcSheetNo(sheetDate),
      title,
      sheetDate,
      templateType,
      status,
      clientOrProject: String(body.clientOrProject || "").trim().slice(0, 160),
      rows: sanitizeCalcRows(body.rows),
      tdsPercent,
      directorNotes: String(body.directorNotes || "").trim().slice(0, 1e3),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso
    };
    db.directorCalculationSheets.unshift(record);
    broadcastState(`Created Director Calculation Sheet ${record.sheetNo}: ${record.title}`, actor);
    return res.status(201).json(record);
  });
  app.put("/api/management/calculation-sheets/:id", (req, res) => {
    if (!Array.isArray(db.directorCalculationSheets)) {
      db.directorCalculationSheets = [];
    }
    const existing = db.directorCalculationSheets.find((s) => s.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Calculation Sheet not found." });
    }
    const body = req.body || {};
    if (body.title !== void 0) {
      const nextTitle = String(body.title || "").trim().slice(0, 160);
      if (!nextTitle) {
        return res.status(400).json({ error: "Calculation Sheet title cannot be empty." });
      }
      existing.title = nextTitle;
    }
    if (body.sheetDate !== void 0) {
      const rawDate = String(body.sheetDate || "").trim();
      if (ISO_DATE_RE.test(rawDate)) existing.sheetDate = rawDate;
    }
    if (body.templateType !== void 0) {
      const rawTpl = String(body.templateType || "").trim();
      if (ALLOWED_CALC_TEMPLATES.includes(rawTpl)) existing.templateType = rawTpl;
    }
    if (body.status === "Working" || body.status === "Finalized") {
      existing.status = body.status;
    }
    if (body.clientOrProject !== void 0) {
      existing.clientOrProject = String(body.clientOrProject || "").trim().slice(0, 160);
    }
    if (body.rows !== void 0) {
      existing.rows = sanitizeCalcRows(body.rows);
    }
    if (body.tdsPercent !== void 0) {
      const rawTds = Number(body.tdsPercent);
      if (Number.isFinite(rawTds) && rawTds >= 0 && rawTds <= 50) {
        existing.tdsPercent = Math.round(rawTds * 100) / 100;
      }
    }
    if (body.directorNotes !== void 0) {
      existing.directorNotes = String(body.directorNotes || "").trim().slice(0, 1e3);
    }
    const actor = String(body.actor || "Managing Director").trim().slice(0, 100) || "Managing Director";
    existing.updatedBy = actor;
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    broadcastState(`Saved Director Calculation Sheet ${existing.sheetNo}`, actor);
    return res.json(existing);
  });
  app.delete("/api/management/calculation-sheets/:id", (req, res) => {
    const idx = (db.directorCalculationSheets || []).findIndex(
      (s) => s.id === req.params.id
    );
    if (idx === -1) {
      return res.status(404).json({ error: "Calculation Sheet not found." });
    }
    const [removed] = db.directorCalculationSheets.splice(idx, 1);
    const actor = String(req.body?.actor || "Managing Director").trim().slice(0, 100) || "Managing Director";
    broadcastState(`Deleted Director Calculation Sheet ${removed.sheetNo}`, actor);
    return res.json({ deleted: true });
  });
  return { app, server, wss, db, saveDatabase };
}
async function startServer() {
  const { app, server, wss, db } = await createServerApp({ enableSockets: true });
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    const legacyImagesPath = path.join(__dirname, "src", "assets", "images");
    if (fs.existsSync(legacyImagesPath)) {
      app.use("/src/assets/images", express.static(legacyImagesPath, { maxAge: "7d" }));
    }
    app.use(express.static(distPath, { maxAge: "1h" }));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        return res.status(404).json({ error: "API endpoint not found" });
      }
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(503).send('Frontend bundle (dist/index.html) not found. Run "npm run build" before starting.');
    });
  }
  if (server) {
    const PORT = Number(process.env.PORT || 3e3);
    const HOST = process.env.HOST || "0.0.0.0";
    server.listen(PORT, HOST, () => {
      console.log(`BNAS SaaS server listening on http://${HOST}:${PORT}`);
    });
    const gracefulShutdown = (signal) => {
      console.log(`Received ${signal}, saving database and shutting down gracefully...`);
      saveDatabase(db);
      if (wss) {
        wss.close(() => {
          server.close(() => {
            process.exit(0);
          });
        });
      } else {
        server.close(() => {
          process.exit(0);
        });
      }
      setTimeout(() => process.exit(0), 5e3).unref();
    };
    process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.once("SIGINT", () => gracefulShutdown("SIGINT"));
  }
}
if (!IS_VERCEL && process.env.DISABLE_AUTO_LISTEN !== "true") {
  startServer().catch((err) => {
    console.error("Failed to start BNAS SaaS server:", err);
    process.exit(1);
  });
}
export {
  createServerApp
};
