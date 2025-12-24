import { PrismaClient } from '@prisma/client';
import { getDateInYMDFormat, generateTicketNumber } from '../utils/utils.js';

const prisma = new PrismaClient();

class TicketDB {
    static async getTicketStats(locationFilter = null, uid = null) {
        try {
          const whereClause = {};
      
          if (uid) {
            const consumer = await prisma.consumers.findUnique({
              where: { uid }
            });
      
            if (!consumer) {
              console.warn(`No consumer found for UID ${uid}`);
              return { total: 0, open: 0, inProgress: 0, resolved: 0, closed: 0 };
            }
      
            whereClause.consumerid = consumer.id;
          } else if (locationFilter && !locationFilter.isAdmin) {
            if (locationFilter.condition === "1=0") {
              return { total: 0, open: 0, inProgress: 0, resolved: 0, closed: 0 };
            }
      
            whereClause.consumers = {
              is: { locationId: locationFilter.locationId }
            };
          }
      
      
          const tickets = await prisma.tickets.findMany({
            where: whereClause,
            select: { id: true, ticketNumber: true, status: true, consumerid: true }
          });
      
      
          return {
            total: tickets.length,
            open: tickets.filter(t => t.status === "OPEN").length,
            inProgress: tickets.filter(t => t.status === "IN_PROGRESS").length,
            resolved: tickets.filter(t => t.status === "RESOLVED").length,
            closed: tickets.filter(t => t.status === "CLOSED").length
          };
        } catch (error) {
          console.error(" TicketDB.getTicketStats: Database error:", error);
          throw error;
        }
      }
      
      
       static async getTicketsTable(page = 1, limit = 10, filters = {}, locationFilter = null, search = '', uid = null) {
        try {
          const skip = (page - 1) * limit;
          const whereClause = {};
      
          if (uid) {
            const consumer = await prisma.consumers.findUnique({
              where: { uid }
            });
      
            if (!consumer) {
              console.warn(`No consumer found for UID ${uid}`);
              return { data: [], total: 0 };
            }
      
            whereClause.consumerid = consumer.id;
          }
          // 🔹 Location filter (only if no UID)
          else if (locationFilter && !locationFilter.isAdmin) {
            if (locationFilter.condition === "1=0") {
              return { data: [], total: 0 };
            }
      
            whereClause.consumers = {
              is: { locationId: locationFilter.locationId }
            };
          }
      
          // 🔹 Apply other filters
          if (filters.status) whereClause.status = filters.status;
          if (filters.type) whereClause.type = filters.type;
          if (filters.category) whereClause.category = filters.category;
          if (filters.priority) whereClause.priority = filters.priority;
          if (filters.ticketNumber) {
            whereClause.ticketNumber = {
              contains: filters.ticketNumber,
              mode: "insensitive"
            };
          }
      
          // 🔹 ConsumerNumber filter (only when no UID)
          if (!uid && filters.consumerNumber) {
            whereClause.consumers = {
              ...whereClause.consumers,
              is: {
                ...(whereClause.consumers?.is || {}),
                consumerNumber: {
                  contains: filters.consumerNumber,
                  mode: "insensitive"
                }
              }
            };
          }
      
          // 🔹 Optional search across subject/description
          if (search) {
            whereClause.OR = [
              { subject: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } }
            ];
          }
      
      
          const totalCount = await prisma.tickets.count({ where: whereClause });
      
          const tickets = await prisma.tickets.findMany({
            where: whereClause,
            include: {
              consumers: {
                select: {
                  id: true,
                  consumerNumber: true,
                  name: true,
                  primaryPhone: true,
                  locations: { select: { name: true, address: true } }
                }
              },
              users_tickets_raisedByIdTousers: {
                select: { firstName: true, lastName: true }
              },
              users_tickets_assignedToIdTousers: {
                select: { firstName: true, lastName: true }
              }
            },
            orderBy: { createdAt: "desc" },
            skip,
            take: limit
          });
      
          const ticketData = tickets.map(ticket => ({
            id: ticket.id,
            ticketNumber: ticket.ticketNumber,
            dtrNumber: ticket.dtrId || "NA", // <-- adjust if relation needed
            subject: ticket.subject,
            category: ticket.category,
            priority: ticket.priority,
            status: ticket.status,
            assignedTo: ticket.users_tickets_assignedToIdTousers
              ? `${ticket.users_tickets_assignedToIdTousers.firstName} ${ticket.users_tickets_assignedToIdTousers.lastName}`
              : null,
            createdAt: ticket.createdAt,
            updatedAt: ticket.updatedAt,
            connectedMeters: [],  // <-- you can add real include if you need these
            meterCount: 0         // <-- same here
          }));
      
          return {
            data: ticketData,
            total: totalCount
          };
        } catch (error) {
          console.error(" TicketDB.getTicketsTable: Database error:", error);
          throw error;
        }
      }
      
      
    static async getLastTwelveMonthsTrends(locationId = null) {
        try {
            const today = new Date();
            const months = [];
            for (let i = 0; i < 12; i++) {
                const date = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1);
                months.push({
                    month: getDateInYMDFormat(date).slice(0, 7)
                });
            }

            const startMonth = new Date(today.getFullYear(), today.getMonth() - 11, 1);
            const endMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);

            const whereClause = {
                createdAt: {
                    gte: startMonth,
                    lt: endMonth
                }
            };
            
            // If locationId is provided, filter tickets by consumer location
            if (locationId) {
                whereClause.consumers = {
                    locationId: locationId
                };
            }

            const tickets = await prisma.tickets.findMany({
                where: whereClause,
                select: {
                    status: true,
                    createdAt: true
                }
            });

            const trendsData = months.map(monthData => {
                const monthTickets = tickets.filter(ticket => {
                    const ticketMonth = getDateInYMDFormat(ticket.createdAt).slice(0, 7);
                    return ticketMonth === monthData.month;
                });

                return {
                    month: monthData.month,
                    open_count: monthTickets.filter(t => t.status === 'OPEN').length,
                    in_progress_count: monthTickets.filter(t => t.status === 'IN_PROGRESS').length,
                    resolved_count: monthTickets.filter(t => t.status === 'RESOLVED').length,
                    closed_count: monthTickets.filter(t => t.status === 'CLOSED').length
                };
            });
            
            return trendsData;
        } catch (error) {
            console.error(' TicketDB.getLastTwelveMonthsTrends: Database error:', error);
            throw error;
        }
    }

    static async getTicketById(ticketId) {
        try {
            const ticket = await prisma.tickets.findUnique({
                where: { id: ticketId },
                include: {
                    consumers: {
                        select: {
                            id: true,
                            consumerNumber: true,
                            name: true,
                            email: true,
                            primaryPhone: true,
                            locations: {
                                select: {
                                    name: true,
                                    address: true
                                }
                            }
                        }
                    },
                    users_tickets_raisedByIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    },
                    users_tickets_assignedToIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    }
                }
            });

            if (!ticket) {
                return null;
            }

            // Map the data similar to getTicketsTable
            const raisedBy = ticket.users_tickets_raisedByIdTousers;
            const assignedTo = ticket.users_tickets_assignedToIdTousers;
            const consumer = ticket.consumers;

            const mappedTicket = {
                id: ticket.id,
                ticketNumber: ticket.ticketNumber,
                subject: ticket.subject,
                description: ticket.description,
                type: ticket.type,
                category: ticket.category,
                priority: ticket.priority,
                status: ticket.status,
                resolution: ticket.resolution,
                // Consumer information from relation
                consumerId: consumer?.id || null,
                consumerName: consumer?.name || 'NA',
                consumerNumber: consumer?.consumerNumber || 'NA',
                consumerMobile: consumer?.primaryPhone || 'NA',
                consumerEmail: consumer?.email || 'NA',
                locationName: consumer?.locations?.name || 'NA',
                locationAddress: consumer?.locations?.address || 'NA',
                raisedBy: raisedBy ? `${raisedBy.firstName} ${raisedBy.lastName}` : null,
                assignedTo: assignedTo ? `${assignedTo.firstName} ${assignedTo.lastName}` : null,
                raisedByEmail: raisedBy?.email || null,
                assignedToEmail: assignedTo?.email || null,
                attachments: ticket.attachments,
                createdAt: ticket.createdAt,
                updatedAt: ticket.updatedAt
            };

            return mappedTicket;
        } catch (error) {
            console.error(' TicketDB.getTicketById: Database error:', error);
            throw error;
        }
    }

    static async getTicketsByDtrId(dtrId) {
        try {
            // Handle both string and numeric dtrId
            const numericDtrId = typeof dtrId === 'string' ? parseInt(dtrId) : dtrId;
            
            return await prisma.tickets.findMany({
                where: { dtrId: numericDtrId },
                include: {
                    users_raisedBy: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true
                        }
                    },
                    users_assignedTo: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            });
        } catch (error) {
            console.error(' TicketDB.getTicketsByDtrId: Database error:', error);
            throw error;
        }
    }

    static async getConsumerDetails(consumerNumber) {
        try {
            const consumer = await prisma.consumers.findUnique({
                where: { consumerNumber },
                include: {
                    locations: {
                        select: {
                            name: true,
                            address: true
                        }
                    }
                }
            });

            if (!consumer) {
                return null;
            }

            return {
                consumerId: consumer.id,
                consumerNumber: consumer.consumerNumber,
                name: consumer.name,
                email: consumer.email,
                primaryPhone: consumer.primaryPhone,
                location: consumer.locations?.name || consumer.locations?.address || null
            };
        } catch (error) {
            console.error('TicketDB.getConsumerDetails: Database error:', error);
            throw error;
        }
    }



    static async generateTicketNumber() {
        try {
            const ticketCount = await prisma.tickets.count();
            const generatedNumber = generateTicketNumber(ticketCount);
            return generatedNumber;
        } catch (error) {
            console.error('TicketDB.generateTicketNumber: Database error:', error);
            throw error;
        }
    }

    static async createTicket(ticketData) {
        try {
            // Generate unique ticket number
            const ticketNumber = await this.generateTicketNumber();
            
            // Get current user ID from the session
            const raisedById = ticketData.raisedById || 1;
            
            // Prepare the data for database insertion
            const ticketCreateData = {
                ticketNumber,
                raisedById,
                type: ticketData.type,
                category: ticketData.category,
                priority: ticketData.priority,
                status: ticketData.status || 'OPEN',
                subject: ticketData.subject,
                description: ticketData.description,
                // Consumer relation
                consumerid: ticketData.consumerId,
                // Attachments
                attachments: ticketData.attachments,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            
            
            // Add other optional fields if they exist
            if (ticketData.assignedToId) {
                ticketCreateData.assignedToId = ticketData.assignedToId;
            }
            
            // Try to create the ticket
            let ticket;
            try {
                ticket = await prisma.tickets.create({
                    data: ticketCreateData,
                    include: {
                        consumers: {
                            select: {
                                id: true,
                                consumerNumber: true,
                                name: true,
                                email: true,
                                primaryPhone: true,
                                locations: {
                                    select: {
                                        name: true,
                                        address: true
                                    }
                                }
                            }
                        },
                        users_tickets_raisedByIdTousers: {
                            select: {
                                username: true,
                                firstName: true,
                                lastName: true,
                                email: true
                            }
                        },
                        users_tickets_assignedToIdTousers: {
                            select: {
                                username: true,
                                firstName: true,
                                lastName: true,
                                email: true
                            }
                        }
                    }
                });
            } catch (createError) {
                // If it's a unique constraint error on ID, try to fix the sequence
                if (createError.message.includes('Unique constraint failed on the fields: (`id`)')) {
                    // Get the current highest ID
                    const highestTicket = await prisma.tickets.findFirst({
                        orderBy: { id: 'desc' },
                        select: { id: true }
                    });
                    
                    if (highestTicket) {
                        // Try to create with explicit ID
                        const nextId = highestTicket.id + 1;
                        ticketCreateData.id = nextId;
                        
                        ticket = await prisma.tickets.create({
                            data: ticketCreateData,
                            include: {
                                consumers: {
                                    select: {
                                        id: true,
                                        consumerNumber: true,
                                        name: true,
                                        email: true,
                                        primaryPhone: true,
                                        locations: {
                                            select: {
                                                name: true,
                                                address: true
                                            }
                                        }
                                    }
                                },
                                users_tickets_raisedByIdTousers: {
                                    select: {
                                        username: true,
                                        firstName: true,
                                        lastName: true,
                                        email: true
                                    }
                                },
                                users_tickets_assignedToIdTousers: {
                                    select: {
                                        username: true,
                                        firstName: true,
                                        lastName: true,
                                        email: true
                                    }
                                }
                            }
                        });
                    } else {
                        throw createError;
                    }
                } else {
                    throw createError;
                }
            }
            
            return ticket;
        } catch (error) {
            console.error('TicketDB.createTicket: Database error:', error);
            throw error;
        }
    }

    
    static async updateTicket(ticketId, updateData) {
        try {
            const ticket = await prisma.tickets.update({
                where: { id: ticketId },
                data: {
                    ...updateData,
                    updatedAt: new Date()
                },
                include: {
                    dtrs: {
                        include: {
                            locations: true
                        }
                    },
                    users_tickets_raisedByIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    },
                    users_tickets_assignedToIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    }
                }
            });
            
            return ticket;
        } catch (error) {
            console.error('TicketDB.updateTicket: Database error:', error);
            throw error;
        }
    }

    static async updateTicketStatus(ticketId, status) {
        try {
            const ticket = await prisma.tickets.update({
                where: { id: ticketId },
                data: {
                    status,
                    updatedAt: new Date()
                },
                include: {
                    dtrs: {
                        include: {
                            locations: true
                        }
                    },
                    users_tickets_raisedByIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    },
                    users_tickets_assignedToIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    }
                }
            });
            
            return ticket;
        } catch (error) {
            console.error('TicketDB.updateTicketStatus: Database error:', error);
            throw error;
        }
    }

    static async assignTicket(ticketId, assignedToId) {
        try {
            const ticket = await prisma.tickets.update({
                where: { id: ticketId },
                data: {
                    assignedToId,
                    status: 'ASSIGNED',
                    updatedAt: new Date()
                },
                include: {
                    dtrs: {
                        include: {
                            locations: true
                        }
                    },
                    users_tickets_raisedByIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    },
                    users_tickets_assignedToIdTousers: {
                        select: {
                            username: true,
                            firstName: true,
                            lastName: true,
                            email: true
                        }
                    }
                }
            });
            
            return ticket;
        } catch (error) {
            console.error('TicketDB.assignTicket: Database error:', error);
            throw error;
        }
    }

    static async deleteTicket(ticketId) {
        try {
            const ticket = await prisma.tickets.delete({
                where: { id: ticketId }
            });
            
            return ticket;
        } catch (error) {
            console.error('TicketDB.deleteTicket: Database error:', error);
            throw error;
        }
    }
}

export default TicketDB; 